/**
 * Worker Pool Service
 *
 * Manages a priority-based worker pool system with:
 * - Admin-reserved workers (high priority; admin jobs only)
 * - Scheduler workers (scheduled report jobs; can take general jobs when idle)
 * - General workers (general/on-demand jobs)
 *
 * Scheduling Rules:
 * 1. Admin requests ONLY use admin workers (no fallback to general workers)
 * 2. Admin requests wait in queue if admin workers are busy
 * 3. Scheduled report jobs use scheduler workers (no fallback to general workers)
 * 4. Scheduler workers may process general jobs ONLY when scheduler queue is empty
 * 5. General workers NEVER process admin/scheduler jobs (even when idle)
 * 6. If admin workers are idle and no admin requests exist, they may process general requests
 * 7. Prevents starvation and race conditions through single dispatcher loop
 */

import logger from '../utils/logger.js';
import db from '../models/index.js';

// Site settings keys for worker configuration
const WORKER_CONFIG_KEYS = {
  ADMIN_WORKERS: 'worker_pool_admin_workers',
  SCHEDULER_WORKERS: 'worker_pool_scheduler_workers',
  GENERAL_WORKERS: 'worker_pool_general_workers',
};

// Default worker configuration (used if site settings not found)
// Total default: 12 (2 admin + 3 scheduler + 7 general)
const DEFAULT_ADMIN_WORKERS = 2;
const DEFAULT_SCHEDULER_WORKERS = 3;
const DEFAULT_GENERAL_WORKERS = 7;

/**
 * Worker State
 * @typedef {Object} WorkerState
 * @property {number} workerId - Unique worker identifier (1..totalWorkers)
 * @property {boolean} isBusy - Whether worker is currently processing a job
 * @property {'admin-reserved'|'scheduler'|'general'} type - Worker type
 * @property {string|null} currentJobId - Currently processing job ID
 * @property {number|null} jobAssignedAt - Timestamp when current job was assigned
 */

/**
 * Job Queue Item
 * @typedef {Object} QueuedJob
 * @property {string} jobId - Job identifier
 * @property {Function} executeFn - Function to execute the job
 * @property {boolean} isAdmin - Whether this is an admin job
 * @property {boolean} isReportSchedule - Whether this job is from report scheduler
 * @property {number} enqueuedAt - Timestamp when job was enqueued
 */

class WorkerPool {
  constructor() {
    // Configuration will be loaded from site settings
    this.adminWorkerCount = DEFAULT_ADMIN_WORKERS;
    this.schedulerWorkerCount = DEFAULT_SCHEDULER_WORKERS;
    this.generalWorkerCount = DEFAULT_GENERAL_WORKERS;
    this.totalWorkers = this.adminWorkerCount + this.schedulerWorkerCount + this.generalWorkerCount;

    // Worker states: Array of WorkerState objects
    this.workers = [];

    // Three separate queues
    this.adminQueue = []; // FIFO queue for admin jobs
    this.schedulerQueue = []; // FIFO queue for scheduled report jobs
    this.generalQueue = []; // FIFO queue for general jobs

    // Dispatcher lock to prevent race conditions
    this.isDispatching = false;
    this.dispatchPending = false;

    // Track active job count
    this.activeJobCount = 0;

    // Initialize workers (will be reconfigured after loading settings)
    this.initializeWorkers();
  }

  /**
   * Load worker configuration from site settings
   * @returns {Promise<void>}
   */
  async loadConfiguration() {
    try {
      const { SiteSetting } = db;
      const settings = await SiteSetting.findAll({
        where: {
          key: [
            WORKER_CONFIG_KEYS.ADMIN_WORKERS,
            WORKER_CONFIG_KEYS.SCHEDULER_WORKERS,
            WORKER_CONFIG_KEYS.GENERAL_WORKERS,
          ],
        },
      });

      const settingsMap = {};
      settings.forEach((setting) => {
        settingsMap[setting.key] = parseInt(setting.value, 10) || null;
      });

      const adminWorkers = settingsMap[WORKER_CONFIG_KEYS.ADMIN_WORKERS];
      const schedulerWorkers = settingsMap[WORKER_CONFIG_KEYS.SCHEDULER_WORKERS];
      const generalWorkers = settingsMap[WORKER_CONFIG_KEYS.GENERAL_WORKERS];

      if (adminWorkers !== null && adminWorkers > 0) {
        this.adminWorkerCount = adminWorkers;
      }

      if (schedulerWorkers !== null && schedulerWorkers > 0) {
        this.schedulerWorkerCount = schedulerWorkers;
      }

      if (generalWorkers !== null && generalWorkers > 0) {
        this.generalWorkerCount = generalWorkers;
      }

      this.totalWorkers =
        this.adminWorkerCount + this.schedulerWorkerCount + this.generalWorkerCount;

      // Reinitialize workers with new configuration
      this.initializeWorkers();

      logger.info('Worker pool configuration loaded from site settings', {
        totalWorkers: this.totalWorkers,
        adminWorkers: this.adminWorkerCount,
        schedulerWorkers: this.schedulerWorkerCount,
        generalWorkers: this.generalWorkerCount,
      });
    } catch (error) {
      logger.warn('Failed to load worker pool configuration from site settings, using defaults', {
        error: error.message,
        adminWorkers: this.adminWorkerCount,
        schedulerWorkers: this.schedulerWorkerCount,
        generalWorkers: this.generalWorkerCount,
      });
    }
  }

  /**
   * Initialize worker array based on current configuration
   */
  initializeWorkers() {
    this.workers = [];
    for (let i = 1; i <= this.totalWorkers; i++) {
      const isAdmin = i <= this.adminWorkerCount;
      const isScheduler =
        !isAdmin && i <= this.adminWorkerCount + this.schedulerWorkerCount;
      this.workers.push({
        workerId: i,
        isBusy: false,
        type: isAdmin ? 'admin-reserved' : isScheduler ? 'scheduler' : 'general',
        currentJobId: null,
        jobAssignedAt: null,
      });
    }

    logger.info('Worker pool workers initialized', {
      totalWorkers: this.totalWorkers,
      adminWorkers: this.adminWorkerCount,
      schedulerWorkers: this.schedulerWorkerCount,
      generalWorkers: this.generalWorkerCount,
    });
  }

  /**
   * Get available admin workers (idle admin-reserved workers)
   * @returns {WorkerState[]}
   */
  getAvailableAdminWorkers() {
    return this.workers.filter((w) => w.type === 'admin-reserved' && !w.isBusy);
  }

  /**
   * Get available general workers (idle general workers)
   * @returns {WorkerState[]}
   */
  getAvailableGeneralWorkers() {
    return this.workers.filter((w) => w.type === 'general' && !w.isBusy);
  }

  /**
   * Get available scheduler workers (idle scheduler workers)
   * @returns {WorkerState[]}
   */
  getAvailableSchedulerWorkers() {
    return this.workers.filter((w) => w.type === 'scheduler' && !w.isBusy);
  }

  /**
   * Get all available workers (any type, idle)
   * @returns {WorkerState[]}
   */
  getAllAvailableWorkers() {
    return this.workers.filter((w) => !w.isBusy);
  }

  /**
   * Check if there are admin jobs waiting
   * @returns {boolean}
   */
  hasAdminJobsWaiting() {
    return this.adminQueue.length > 0;
  }

  /**
   * Check if there are general jobs waiting
   * @returns {boolean}
   */
  hasGeneralJobsWaiting() {
    return this.generalQueue.length > 0;
  }

  /**
   * Check if there are scheduler jobs waiting
   * @returns {boolean}
   */
  hasSchedulerJobsWaiting() {
    return this.schedulerQueue.length > 0;
  }

  /**
   * Dispatcher: Assigns jobs to workers based on priority rules
   * This assigns multiple jobs in parallel without blocking
   * Uses a lock mechanism to ensure only one dispatch runs at a time
   */
  async dispatch() {
    // Prevent concurrent dispatches
    if (this.isDispatching) {
      this.dispatchPending = true;
      return;
    }

    this.isDispatching = true;

    try {
      let assignmentCount = 0; // Track number of assignments made

      // Log dispatch start for debugging
      logger.debug('Dispatcher running', {
        adminQueue: this.adminQueue.length,
        schedulerQueue: this.schedulerQueue.length,
        generalQueue: this.generalQueue.length,
        availableAdminWorkers: this.getAvailableAdminWorkers().length,
        availableSchedulerWorkers: this.getAvailableSchedulerWorkers().length,
        availableGeneralWorkers: this.getAvailableGeneralWorkers().length,
      });

      // ============================================================
      // PRIORITY RULE 1: Admin jobs → Admin workers ONLY
      // Admin jobs wait in queue if admin workers are busy (no fallback)
      // ============================================================
      // Get fresh list of available workers each iteration to handle concurrent changes
      let availableAdminWorkers = this.getAvailableAdminWorkers();
      while (this.adminQueue.length > 0 && availableAdminWorkers.length > 0) {
        const job = this.adminQueue.shift();
        const worker = availableAdminWorkers[0]; // Take first available
        this.assignJobToWorker(job, worker); // Assign immediately (fire-and-forget)
        assignmentCount++;
        // Refresh available workers list (worker is now busy)
        availableAdminWorkers = this.getAvailableAdminWorkers();
      }

      // ============================================================
      // PRIORITY RULE 2: Scheduler jobs → Scheduler workers ONLY
      // Scheduled report jobs use scheduler workers (no fallback)
      // ============================================================
      let availableSchedulerWorkers = this.getAvailableSchedulerWorkers();
      while (this.schedulerQueue.length > 0 && availableSchedulerWorkers.length > 0) {
        const job = this.schedulerQueue.shift();
        const worker = availableSchedulerWorkers[0]; // Take first available
        this.assignJobToWorker(job, worker); // Assign immediately (fire-and-forget)
        assignmentCount++;
        // Refresh available workers list (worker is now busy)
        availableSchedulerWorkers = this.getAvailableSchedulerWorkers();
      }

      // ============================================================
      // PRIORITY RULE 3: General jobs → General workers
      // General workers can ALWAYS process general jobs (independent of admin/scheduler queues)
      // ============================================================
      let availableGeneralWorkers = this.getAvailableGeneralWorkers();
      while (this.generalQueue.length > 0 && availableGeneralWorkers.length > 0) {
        const job = this.generalQueue.shift();
        const worker = availableGeneralWorkers[0]; // Take first available
        this.assignJobToWorker(job, worker); // Assign immediately (fire-and-forget)
        assignmentCount++;
        // Refresh available workers list (worker is now busy)
        availableGeneralWorkers = this.getAvailableGeneralWorkers();
      }

      // ============================================================
      // PRIORITY RULE 4: General jobs → Scheduler workers
      // Only if scheduler workers are idle AND no scheduler jobs are waiting
      // This allows scheduler workers to help with general load when idle
      // ============================================================
      if (!this.hasSchedulerJobsWaiting() && this.generalQueue.length > 0) {
        let availableSchedulerWorkersForGeneral = this.getAvailableSchedulerWorkers();
        while (this.generalQueue.length > 0 && availableSchedulerWorkersForGeneral.length > 0) {
          const job = this.generalQueue.shift();
          const worker = availableSchedulerWorkersForGeneral[0]; // Take first available
          this.assignJobToWorker(job, worker); // Assign immediately (fire-and-forget)
          assignmentCount++;
          availableSchedulerWorkersForGeneral = this.getAvailableSchedulerWorkers();
        }
      }

      // ============================================================
      // PRIORITY RULE 5: General jobs → Admin workers
      // Only if admin workers are idle AND no admin jobs are waiting
      // This allows admin workers to help with general load when idle
      // ============================================================
      if (!this.hasAdminJobsWaiting() && this.generalQueue.length > 0) {
        let availableAdminWorkersForGeneral = this.getAvailableAdminWorkers();
        while (this.generalQueue.length > 0 && availableAdminWorkersForGeneral.length > 0) {
          const job = this.generalQueue.shift();
          const worker = availableAdminWorkersForGeneral[0]; // Take first available
          this.assignJobToWorker(job, worker); // Assign immediately (fire-and-forget)
          assignmentCount++;
          availableAdminWorkersForGeneral = this.getAvailableAdminWorkers();
        }
      }

      // Log assignments made
      if (assignmentCount > 0) {
        logger.info('Dispatcher assigned jobs in parallel', {
          assignmentCount,
          adminQueueSize: this.adminQueue.length,
          schedulerQueueSize: this.schedulerQueue.length,
          generalQueueSize: this.generalQueue.length,
          activeJobs: this.activeJobCount,
          totalWorkers: this.totalWorkers,
          workerStatus: {
            adminWorkers: {
              total: this.adminWorkerCount,
              busy: this.workers.filter((w) => w.type === 'admin-reserved' && w.isBusy).length,
              idle: this.workers.filter((w) => w.type === 'admin-reserved' && !w.isBusy).length,
            },
            schedulerWorkers: {
              total: this.schedulerWorkerCount,
              busy: this.workers.filter((w) => w.type === 'scheduler' && w.isBusy).length,
              idle: this.workers.filter((w) => w.type === 'scheduler' && !w.isBusy).length,
            },
            generalWorkers: {
              total: this.generalWorkerCount,
              busy: this.workers.filter((w) => w.type === 'general' && w.isBusy).length,
              idle: this.workers.filter((w) => w.type === 'general' && !w.isBusy).length,
            },
          },
        });
      } else {
        // Log when dispatcher runs but no assignments made (for debugging)
        const hasJobs =
          this.adminQueue.length > 0 ||
          this.schedulerQueue.length > 0 ||
          this.generalQueue.length > 0;
        const hasAvailableWorkers =
          this.getAvailableAdminWorkers().length > 0 ||
          this.getAvailableSchedulerWorkers().length > 0 ||
          this.getAvailableGeneralWorkers().length > 0;

        if (hasJobs && hasAvailableWorkers) {
          logger.warn('Dispatcher ran but made no assignments - possible issue', {
            adminQueue: this.adminQueue.length,
            schedulerQueue: this.schedulerQueue.length,
            generalQueue: this.generalQueue.length,
            availableAdminWorkers: this.getAvailableAdminWorkers().length,
            availableSchedulerWorkers: this.getAvailableSchedulerWorkers().length,
            availableGeneralWorkers: this.getAvailableGeneralWorkers().length,
          });
        }
      }
    } finally {
      this.isDispatching = false;

      // If another dispatch was requested while we were dispatching, run it now
      // CRITICAL: Run immediately (synchronously) if there are jobs waiting
      // This ensures continuous processing without delays
      if (this.dispatchPending) {
        this.dispatchPending = false;
        // Check if there are jobs waiting - if so, dispatch immediately
        // This prevents delays when processing large batches
        if (this.adminQueue.length > 0 || this.schedulerQueue.length > 0 || this.generalQueue.length > 0) {
          // Run dispatch immediately (synchronously) to minimize delay
          // This is safe because we just released the lock
          this.dispatch().catch((error) => {
            logger.error('Error in pending dispatch', {
              error: error.message,
              stack: error.stack,
            });
          });
        } else {
          // No jobs waiting, use nextTick for minimal overhead
          process.nextTick(() => this.dispatch());
        }
      }
    }
  }

  /**
   * Assign a job to a worker
   * This function is fire-and-forget - it spawns the worker thread and returns immediately
   * Multiple calls run in parallel without blocking
   * @param {QueuedJob} job - Job to assign
   * @param {WorkerState} workerState - Worker state to assign job to
   */
  assignJobToWorker(job, workerState) {
    // Clear any previous job assignment (safety check)
    if (workerState.isBusy && workerState.currentJobId) {
      logger.warn('Assigning new job to worker that was already busy', {
        workerId: workerState.workerId,
        previousJobId: workerState.currentJobId,
        newJobId: job.jobId,
      });
    }

    workerState.isBusy = true;
    workerState.currentJobId = job.jobId;
    workerState.jobAssignedAt = Date.now();
    this.activeJobCount++;

    logger.info('Assigning job to worker', {
      jobId: job.jobId,
      workerId: workerState.workerId,
      workerType: workerState.type,
      isAdminJob: job.isAdmin,
      isReportScheduleJob: job.isReportSchedule,
      queueSizes: {
        admin: this.adminQueue.length,
        scheduler: this.schedulerQueue.length,
        general: this.generalQueue.length,
      },
      workerStatus: {
        totalWorkers: this.totalWorkers,
        adminWorkersBusy: this.workers.filter((w) => w.type === 'admin-reserved' && w.isBusy)
          .length,
        adminWorkersIdle: this.workers.filter((w) => w.type === 'admin-reserved' && !w.isBusy)
          .length,
        schedulerWorkersBusy: this.workers.filter((w) => w.type === 'scheduler' && w.isBusy)
          .length,
        schedulerWorkersIdle: this.workers.filter((w) => w.type === 'scheduler' && !w.isBusy)
          .length,
        generalWorkersBusy: this.workers.filter((w) => w.type === 'general' && w.isBusy).length,
        generalWorkersIdle: this.workers.filter((w) => w.type === 'general' && !w.isBusy).length,
      },
    });

    // Execute the job function, passing the workerId
    // The executeFn will spawn the worker thread and handle the job
    // This returns immediately - worker thread runs in parallel
    // DON'T await - fire and forget so multiple jobs can start simultaneously
    job.executeFn(workerState.workerId).catch((error) => {
      // Error handling - if executeFn fails immediately (e.g., can't spawn worker)
      logger.error('Error executing job in worker pool', {
        jobId: job.jobId,
        workerId: workerState.workerId,
        error: error.message,
        stack: error.stack,
      });
      // Worker will be freed when job completes (via onJobComplete callback)
      // But if there's an immediate error, free it now
      this.onJobComplete(workerState.workerId, job.jobId);
    });
  }

  /**
   * Mark a worker as available after job completion
   * @param {number} workerId - Worker ID that completed
   * @param {string} jobId - Job ID that completed
   */
  onJobComplete(workerId, jobId) {
    const worker = this.workers.find((w) => w.workerId === workerId);
    if (!worker) {
      logger.warn('Worker not found on job complete', { workerId, jobId });
      return;
    }

    // Check if worker is already free (idempotent - safe to call multiple times)
    if (!worker.isBusy) {
      // Worker is already free - this is fine (might be called multiple times)
      logger.debug('Worker already free on job complete', {
        workerId,
        jobId,
        currentJobId: worker.currentJobId,
      });
      return;
    }

    // Verify this is the correct job (safety check)
    // If jobId doesn't match, log warning but still free the worker to prevent stuck workers
    if (worker.currentJobId !== jobId) {
      logger.warn(
        'Job ID mismatch on job complete - freeing worker anyway to prevent stuck state',
        {
          workerId,
          expectedJobId: worker.currentJobId,
          completedJobId: jobId,
          workerType: worker.type,
        }
      );
      // Still free the worker to prevent it from being stuck
    }

    // Free the worker regardless of jobId match (prevents stuck workers)
    const jobDuration = worker.jobAssignedAt ? Date.now() - worker.jobAssignedAt : null;
    const completedJobId = worker.currentJobId || jobId; // Use currentJobId if available, fallback to provided jobId
    worker.isBusy = false;
    worker.currentJobId = null;
    worker.jobAssignedAt = null;
    this.activeJobCount = Math.max(0, this.activeJobCount - 1); // Prevent negative count

    logger.info('Worker freed - ready for next job', {
      workerId,
      completedJobId: completedJobId,
      workerType: worker.type,
      jobDurationMs: jobDuration,
      activeJobs: this.activeJobCount,
      queueStatus: {
        adminQueue: this.adminQueue.length,
        schedulerQueue: this.schedulerQueue.length,
        generalQueue: this.generalQueue.length,
        adminWorkersIdle: this.workers.filter((w) => w.type === 'admin-reserved' && !w.isBusy)
          .length,
        schedulerWorkersIdle: this.workers.filter((w) => w.type === 'scheduler' && !w.isBusy)
          .length,
        generalWorkersIdle: this.workers.filter((w) => w.type === 'general' && !w.isBusy).length,
      },
    });

    // Trigger dispatch to assign next job immediately
    // CRITICAL: Always trigger dispatch when worker becomes available
    // Use fast path if dispatcher is idle, otherwise mark as pending
    // The dispatcher will run again immediately after current dispatch completes
    if (!this.isDispatching) {
      // Fast path: dispatch immediately if dispatcher is idle
      // Don't await - fire and forget to avoid blocking
      this.dispatch().catch((error) => {
        logger.error('Error in dispatch after job complete', {
          workerId,
          jobId,
          error: error.message,
        });
      });
    } else {
      // Dispatcher is busy - mark as pending
      // It will run again immediately after current dispatch completes
      this.dispatchPending = true;
    }
  }

  /**
   * Enqueue a job with priority based on role
   * This is synchronous and non-blocking - dispatch runs asynchronously
   * @param {string} jobId - Job identifier
   * @param {Function} executeFn - Function to execute the job
   * @param {boolean} isAdmin - Whether this is an admin job
   * @param {boolean} [isReportSchedule=false] - Whether this job should go to scheduler queue
   */
  enqueue(jobId, executeFn, isAdmin, isReportSchedule = false) {
    const job = {
      jobId,
      executeFn,
      isAdmin,
      isReportSchedule: Boolean(isReportSchedule),
      enqueuedAt: Date.now(),
    };

    if (job.isAdmin) {
      this.adminQueue.push(job);
      logger.info('Admin job enqueued', {
        jobId,
        adminQueueSize: this.adminQueue.length,
        schedulerQueueSize: this.schedulerQueue.length,
        generalQueueSize: this.generalQueue.length,
      });
    } else if (job.isReportSchedule) {
      this.schedulerQueue.push(job);
      logger.info('Scheduler job enqueued', {
        jobId,
        adminQueueSize: this.adminQueue.length,
        schedulerQueueSize: this.schedulerQueue.length,
        generalQueueSize: this.generalQueue.length,
      });
    } else {
      this.generalQueue.push(job);
      logger.info('General job enqueued', {
        jobId,
        adminQueueSize: this.adminQueue.length,
        schedulerQueueSize: this.schedulerQueue.length,
        generalQueueSize: this.generalQueue.length,
      });
    }

    // Trigger dispatch to assign job to worker
    // Try synchronous dispatch first if not already dispatching (fast path)
    // Fallback to async if dispatcher is busy
    if (!this.isDispatching) {
      // Fast path: dispatch synchronously if dispatcher is idle
      this.dispatch().catch((error) => {
        logger.error('Error in dispatch after enqueue', {
          jobId,
          error: error.message,
          stack: error.stack,
        });
      });
    } else {
      // Slow path: defer to next tick if dispatcher is busy
      // This prevents blocking while still dispatching quickly when idle
      process.nextTick(() => {
        this.dispatch().catch((error) => {
          logger.error('Error in dispatch after enqueue', {
            jobId,
            error: error.message,
            stack: error.stack,
          });
        });
      });
    }
  }

  /**
   * Get queue statistics with detailed worker information
   * @returns {Object} Queue statistics
   */
  getStats() {
    const adminWorkers = this.workers.filter((w) => w.type === 'admin-reserved');
    const schedulerWorkers = this.workers.filter((w) => w.type === 'scheduler');
    const generalWorkers = this.workers.filter((w) => w.type === 'general');

    // Get detailed worker status with timing information
    const workerDetails = this.workers.map((w) => {
      const jobRunningTime = w.jobAssignedAt ? Date.now() - w.jobAssignedAt : null;
      return {
        workerId: w.workerId,
        type: w.type,
        isBusy: w.isBusy,
        currentJobId: w.currentJobId || null,
        jobAssignedAt: w.jobAssignedAt ? new Date(w.jobAssignedAt).toISOString() : null,
        jobRunningTimeMs: jobRunningTime,
      };
    });

    return {
      totalWorkers: this.totalWorkers,
      adminWorkers: {
        total: adminWorkers.length,
        busy: adminWorkers.filter((w) => w.isBusy).length,
        idle: adminWorkers.filter((w) => !w.isBusy).length,
      },
      schedulerWorkers: {
        total: schedulerWorkers.length,
        busy: schedulerWorkers.filter((w) => w.isBusy).length,
        idle: schedulerWorkers.filter((w) => !w.isBusy).length,
      },
      generalWorkers: {
        total: generalWorkers.length,
        busy: generalWorkers.filter((w) => w.isBusy).length,
        idle: generalWorkers.filter((w) => !w.isBusy).length,
      },
      queues: {
        admin: this.adminQueue.length,
        scheduler: this.schedulerQueue.length,
        general: this.generalQueue.length,
      },
      activeJobs: this.activeJobCount,
      configuration: {
        adminWorkerCount: this.adminWorkerCount,
        schedulerWorkerCount: this.schedulerWorkerCount,
        generalWorkerCount: this.generalWorkerCount,
      },
      workers: workerDetails, // Detailed worker status
    };
  }

  /**
   * Reload configuration from site settings
   * Useful when configuration is updated at runtime
   * @returns {Promise<void>}
   */
  async reloadConfiguration() {
    await this.loadConfiguration();
  }

  /**
   * Gracefully shutdown all workers
   */
  async shutdown() {
    logger.info('Shutting down worker pool...', {
      activeJobs: this.activeJobCount,
      adminQueue: this.adminQueue.length,
      schedulerQueue: this.schedulerQueue.length,
      generalQueue: this.generalQueue.length,
    });

    // Wait for all active jobs to complete
    const maxWaitTime = 60000; // 60 seconds
    const startTime = Date.now();

    while (this.activeJobCount > 0 && Date.now() - startTime < maxWaitTime) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (this.activeJobCount > 0) {
      logger.warn('Some jobs did not complete before shutdown timeout', {
        activeJobs: this.activeJobCount,
      });
    }

    logger.info('Worker pool shutdown complete');
  }
}

// Singleton instance
const workerPool = new WorkerPool();

// Load configuration on startup
workerPool.loadConfiguration().catch((error) => {
  logger.error('Failed to load worker pool configuration', {
    error: error.message,
  });
});

export default workerPool;
