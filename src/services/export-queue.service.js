/**
 * Export Queue Service
 *
 * Manages durable export jobs using a priority-based worker pool system
 * and database for persistence and crash recovery.
 *
 * Features:
 * - Priority-based worker pool: admin-reserved + scheduler + general workers
 * - FIFO ordering within each priority queue
 * - Database-backed persistence
 * - Automatic crash recovery on startup
 * - Non-blocking API endpoints (queue operations don't block HTTP responses)
 */

import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import db from '../models/index.js';
const {
  ExportJob: ExportJobModel,
  ReportScheduleJobLog: ReportScheduleJobLogModel,
  Sequelize,
} = db;
import logger from '../utils/logger.js';
import workerPool from './worker-pool.service.js';
import { updateCachedRequestSharePointUrl } from './request-cache.service.js';
import auditService from '../utils/audit.service.js';
import { getReportHandler } from '../modules/reports/core/report-registry.js';
import '../modules/reports/core/report-handlers.js';
import { getSiteSettings } from '../modules/reports/services/site-settings.service.js';

const { Op } = Sequelize;

const updateReportScheduleJobLogByExportJobId = async (jobId, updates) => {
  if (!jobId || !updates || typeof updates !== 'object') return;
  try {
    // Only scheduled jobs will have a row; for general jobs this is a no-op.
    const row = await ReportScheduleJobLogModel.findOne({
      where: { export_job_id: jobId },
    });
    if (!row) return;
    await row.update(updates);
  } catch (err) {
    logger.error('Failed to update report schedule job log', {
      jobId,
      updates: Object.keys(updates || {}),
      error: err.message,
    });
  }
};

// Get worker file path (absolute path for worker threads)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const WORKER_FILE = join(__dirname, '../workers/export.worker.js');

// Track active workers for monitoring and cleanup
const activeWorkers = new Map(); // jobId -> { worker: Worker, workerId: number }

/**
 * Helper function to log audit event for export job status changes
 * @param {string} jobId - Job ID
 * @param {string} oldStatus - Previous status
 * @param {string} newStatus - New status
 * @param {string} reportKey - Report key (optional)
 */
const logStatusChange = async (jobId, oldStatus, newStatus, reportKey = null) => {
  if (oldStatus === newStatus) {
    return; // No change, skip logging
  }

  // If reportKey is not provided, try to fetch it from the job
  if (!reportKey) {
    try {
      const job = await ExportJobModel.findByPk(jobId);
      if (job && job.report_key) {
        reportKey = job.report_key;
      }
    } catch (err) {
      logger.error('Failed to fetch report_key for status change audit log', {
        jobId,
        error: err.message,
      });
    }
  }

  if (reportKey) {
    auditService
      .log(
        'REPORT_STATUS_UPDATED',
        `Report job ${jobId} status changed from ${oldStatus} to ${newStatus} for report ${reportKey}`
      )
      .catch((err) => {
        logger.error('Failed to log audit event REPORT_STATUS_UPDATED', {
          error: err.message,
          jobId,
          oldStatus,
          newStatus,
        });
      });
  }
};

const checkMaxReportRecordsLimit = async ({ email, filters, role, hierarchy, reportKey }) => {
  const settingsMap = await getSiteSettings(['max_report_records_limit']);
  const limitRaw = settingsMap?.max_report_records_limit;
  const limit = limitRaw ? parseInt(String(limitRaw).trim(), 10) : 1000000;
  if (!Number.isFinite(limit) || limit <= 0) {
    return { ok: true, limit };
  }

  const hasRole = typeof role === 'string' && role.trim() !== '';
  const isAdmin = hasRole && role.toUpperCase() === 'ADMIN';
  const hasHierarchy = hierarchy && typeof hierarchy === 'object';
  if (!hasRole || (!hasHierarchy && !isAdmin)) {
    logger.warn('Skipping record limit check due to missing role/hierarchy', {
      reportKey,
      hasRole,
      hasHierarchy,
    });
    return { ok: true, limit };
  }

  const handler = getReportHandler(reportKey);
  if (!handler || typeof handler.getRecordCount !== 'function') {
    logger.warn('No record count handler found for report, skipping limit check', {
      reportKey,
    });
    return { ok: true, limit };
  }

  const totalRecords = await handler.getRecordCount(email, filters, role, hierarchy);
  if (totalRecords > limit) {
    const formattedLimit = limit.toLocaleString('en-IN');
    const maxRecordsMessage = `The requested report contains more than ${formattedLimit} records. Please apply at least one filter to narrow down the data before downloading the report.`;
    return { ok: false, limit, totalRecords, message: maxRecordsMessage };
  }

  return { ok: true, limit, totalRecords };
};

/**
 * Execute an export job using a worker thread
 * This spawns a worker thread to handle heavy DB + Excel work,
 * keeping the main thread responsive for API requests.
 *
 * @param {string} jobId - Job identifier
 * @param {number} workerId - Worker ID assigned by worker pool
 * @returns {Promise<void>}
 */
const executeExportJob = async (jobId, workerId) => {
  const startTime = Date.now();

  try {
    // Load job from database FIRST to check status
    const job = await ExportJobModel.findByPk(jobId);

    if (!job) {
      logger.error(`Export job ${jobId} not found in database`, { jobId });
      workerPool.onJobComplete(workerId, jobId);
      return;
    }

    // Only process if job is still queued (prevent duplicate processing)
    // This ensures jobs wait in queue until concurrency allows them to run
    // Also check if job has been expired
    if (job.status !== 'queued') {
      if (job.status === 'expired') {
        logger.warn(`Export job ${jobId} has been expired, skipping`, {
          jobId,
          currentStatus: job.status,
        });
      } else {
        logger.warn(`Export job ${jobId} is not in queued status, skipping`, {
          jobId,
          currentStatus: job.status,
        });
      }
      workerPool.onJobComplete(workerId, jobId);
      return;
    }

    const payload = job.payload || {};
    const requestStart = payload.requestStart || null;
    const fromRequestMs = requestStart ? Date.now() - Number(requestStart) : null;

    const poolStats = workerPool.getStats();
    logger.info('\x1b[35m[EXPORT_TIMING][QUEUE] Job starting in worker thread\x1b[0m', {
      jobId,
      workerId,
      activeJobs: poolStats.activeJobs,
      adminQueue: poolStats.queues.admin,
      generalQueue: poolStats.queues.general,
      ...(fromRequestMs !== null && { msFromRequestToStart: fromRequestMs }),
    });

    // Extract payload
    const { email, month, routeVersion, role, hierarchy, reportKey, filters, isAdmin } =
      job.payload || {};

    if (!email) {
      const oldStatus = job.status;
      await job.update({
        status: 'failed',
        error_message: 'Email is required in job payload',
        updated_at: new Date(),
      });

      // Audit log for status change
      await logStatusChange(jobId, oldStatus, 'failed', job.report_key);

      workerPool.onJobComplete(workerId, jobId);
      return;
    }

    const resolvedReportKey = reportKey || 'astra_report';
    const resolvedFilters = filters || {};

    try {
      const limitCheck = await checkMaxReportRecordsLimit({
        email,
        filters: resolvedFilters,
        role,
        hierarchy,
        reportKey: resolvedReportKey,
      });
      if (!limitCheck.ok) {
        const oldStatus = job.status;
        await job.update({
          status: 'failed',
          error_message: limitCheck.message,
          updated_at: new Date(),
          is_data_available: false,
        });
        await logStatusChange(jobId, oldStatus, 'failed', job.report_key);
        await updateReportScheduleJobLogByExportJobId(jobId, {
          status: 'failed',
          completed_at: new Date(),
          error_message: limitCheck.message,
        });
        workerPool.onJobComplete(workerId, jobId);
        return;
      }
    } catch (limitErr) {
      const oldStatus = job.status;
      await job.update({
        status: 'failed',
        error_message: `Failed to check report record limit: ${limitErr.message}`,
        updated_at: new Date(),
        is_data_available: false,
      });
      await logStatusChange(jobId, oldStatus, 'failed', job.report_key);
      await updateReportScheduleJobLogByExportJobId(jobId, {
        status: 'failed',
        completed_at: new Date(),
        error_message: `Failed to check report record limit: ${limitErr.message}`,
      });
      workerPool.onJobComplete(workerId, jobId);
      return;
    }

    // Update status to 'processing' when worker pool actually starts processing
    // Status flow: queued → processing → generating_file → completed/failed
    const oldStatus = job.status;
    await job.update({
      status: 'processing',
      updated_at: new Date(),
    });

    // Audit log for status change
    await logStatusChange(jobId, oldStatus, 'processing', job.report_key);
    await updateReportScheduleJobLogByExportJobId(jobId, { status: 'processing' });

    logger.info(`Export job ${jobId} started in worker thread`, {
      jobId,
      workerId,
      status: 'running',
      routeVersion: routeVersion || 'v3',
      timestamp: new Date().toISOString(),
    });

    // Spawn worker thread to handle heavy work
    // Pass role and hierarchy to avoid duplicate fetching in worker thread
    // Scheduled jobs always use v4 so they upload to SharePoint and we store sharepoint_url
    const isReportScheduleJob = job.payload?.isReportSchedule === true || job.is_report_schedule === true;
    const workerRouteVersion = isReportScheduleJob ? 'v4' : (routeVersion || 'v3');

    const worker = new Worker(WORKER_FILE, {
      workerData: {
        jobId,
        email,
        month,
        routeVersion: workerRouteVersion,
        isReportSchedule: isReportScheduleJob,
        role, // Pass role to avoid duplicate DB query
        hierarchy, // Pass hierarchy to avoid duplicate DB query
        reportKey: resolvedReportKey,
        filters: resolvedFilters,
      },
    });

    // Track worker with workerId for cleanup
    activeWorkers.set(jobId, { worker, workerId });

    // Handle worker messages
    worker.on('message', async (message) => {
      const {
        status,
        filePath,
        fileName,
        error,
        message: msg,
        memoryMB,
        duration,
        jobStatus,
        sharepointUrl,
        is_data_available = true,
      } = message;

      // Update job status in DB based on worker progress
      let jobRecord = await ExportJobModel.findByPk(jobId);
      if (!jobRecord) {
        logger.error(`Export job ${jobId} not found when updating status`, {
          jobId,
          workerId,
        });
        // Free worker even if job record not found (prevents stuck worker)
        workerPool.onJobComplete(workerId, jobId);
        return;
      }

      // Update status if worker sends a specific jobStatus
      if (jobStatus && jobStatus !== jobRecord.status) {
        const oldStatus = jobRecord.status;
        await jobRecord.update({
          status: jobStatus,
          is_data_available: is_data_available || false,
          updated_at: new Date(),
        });
        logger.info(`Export job ${jobId} status updated to: ${jobStatus}`, {
          jobId,
          status: jobStatus,
        });

        // Audit log for status change
        await logStatusChange(jobId, oldStatus, jobStatus, jobRecord.report_key);
        await updateReportScheduleJobLogByExportJobId(jobId, { status: jobStatus });

        // Refresh jobRecord after update
        jobRecord = await ExportJobModel.findByPk(jobId);
      }

      if (status === 'processing') {
        // Log progress updates
        logger.info(`Export job ${jobId} progress: ${msg}`, {
          jobId,
          message: msg,
          ...(memoryMB && { memoryMB }),
        });
        return;
      }

      if (status === 'completed') {
        logger.info(`Export job ${jobId} completed in worker thread`, {
          jobId,
          workerId,
          fileName,
          sharepointUrl,
          duration,
        });

        const oldStatus = jobRecord.status;
        const updateData = {
          status: 'completed',
          file_name: fileName || null,
          is_data_available: is_data_available || false,
          updated_at: new Date(),
        };

        // Store file_path for v3, sharepoint_url for v4
        if (sharepointUrl) {
          updateData.sharepoint_url = sharepointUrl;
        } else {
          updateData.file_path = filePath || null;
        }

        await jobRecord.update(updateData);

        // Audit log for status change
        await logStatusChange(jobId, oldStatus, 'completed', jobRecord.report_key);
        await updateReportScheduleJobLogByExportJobId(jobId, {
          status: 'completed',
          completed_at: new Date(),
          error_message: null,
          sharepoint_url: sharepointUrl || null,
          file_path: filePath || null,
          file_name: fileName || null,
        });

        // Update cached_requests entry with the final SharePoint URL and filename (if any)
        try {
          await updateCachedRequestSharePointUrl({
            email,
            reportKey: reportKey || null,
            filters: filters || {},
            isAdmin: !!isAdmin,
            sharepointUrl: sharepointUrl || null,
            filename: fileName || null,
          });
        } catch (cacheError) {
          logger.error('Error updating request cache after export job completion', {
            jobId,
            reportKey,
            error: cacheError.message,
            stack: cacheError.stack,
          });
        }

        logger.info(`Export job ${jobId} completed successfully`, {
          jobId,
          filePath,
          fileName,
          sharepointUrl,
          duration,
        });

        // Audit log for slow path job completed (if job_type is SLOW)
        // Reload job to get the latest job_type
        const completedJob = await ExportJobModel.findByPk(jobId);
        if (completedJob && completedJob.job_type === 'SLOW' && completedJob.report_key) {
          auditService
            .log(
              'SLOW_PATH_JOB_COMPLETED',
              `Report ${completedJob.report_key} completed for user ${email} via slow path`
            )
            .catch((err) => {
              logger.error('Failed to log audit event SLOW_PATH_JOB_COMPLETED', {
                error: err.message,
                jobId,
              });
            });
        }

        // CRITICAL: Free the worker immediately when job completes
        // Don't wait for worker thread to exit (it may not exit immediately due to DB connections)
        // This ensures the worker can pick up the next job right away
        workerPool.onJobComplete(workerId, jobId);
      } else if (status === 'failed') {
        const oldStatus = jobRecord.status;
        await jobRecord.update({
          status: 'failed',
          error_message: error || 'Unknown error',
          is_data_available: is_data_available || false,
          updated_at: new Date(),
        });

        // Audit log for status change
        await logStatusChange(jobId, oldStatus, 'failed', jobRecord.report_key);
        await updateReportScheduleJobLogByExportJobId(jobId, {
          status: 'failed',
          completed_at: new Date(),
          error_message: error || 'Unknown error',
        });

        logger.error(`Export job ${jobId} failed in worker`, {
          jobId,
          error,
          duration,
        });

        // Audit log for report job failed
        const failedJob = await ExportJobModel.findByPk(jobId);
        if (failedJob && failedJob.report_key) {
          auditService
            .log('REPORT_JOB_FAILED', `Report ${failedJob.report_key} failed for job ${jobId}`)
            .catch((err) => {
              logger.error('Failed to log audit event REPORT_JOB_FAILED', {
                error: err.message,
                jobId,
              });
            });
        }

        // CRITICAL: Free the worker immediately when job fails
        // Don't wait for worker thread to exit
        workerPool.onJobComplete(workerId, jobId);
      }
    });

    // Handle worker errors
    worker.on('error', async (error) => {
      logger.error(`Worker error for job ${jobId}`, {
        jobId,
        workerId,
        error: error.message,
        stack: error.stack,
      });

      const jobRecord = await ExportJobModel.findByPk(jobId);
      if (jobRecord) {
        const oldStatus = jobRecord.status;
        await jobRecord.update({
          status: 'failed',
          error_message: `Worker error: ${error.message}`,
          updated_at: new Date(),
        });

        // Audit log for status change
        await logStatusChange(jobId, oldStatus, 'failed', jobRecord.report_key);
        await updateReportScheduleJobLogByExportJobId(jobId, {
          status: 'failed',
          completed_at: new Date(),
          error_message: `Worker error: ${error.message}`,
        });

        // Audit log for report job failed (worker error)
        if (jobRecord.report_key) {
          auditService
            .log('REPORT_JOB_FAILED', `Report ${jobRecord.report_key} failed for job ${jobId}`)
            .catch((err) => {
              logger.error('Failed to log audit event REPORT_JOB_FAILED', {
                error: err.message,
                jobId,
              });
            });
        }
      }

      activeWorkers.delete(jobId);

      // CRITICAL: Free the worker immediately when worker error occurs
      // This ensures the worker can pick up the next job
      workerPool.onJobComplete(workerId, jobId);
    });

    // Handle worker exit
    // NOTE: onJobComplete is now called when we receive 'completed' or 'failed' message
    // This handler is kept for cleanup and logging, but we check if worker is already freed
    worker.on('exit', (code) => {
      activeWorkers.delete(jobId);

      if (code !== 0) {
        logger.warn(`Worker for job ${jobId} exited with code ${code}`, {
          jobId,
          workerId,
          exitCode: code,
        });
      }

      const poolStats = workerPool.getStats();
      logger.info(`Export job ${jobId} worker thread exited`, {
        jobId,
        workerId,
        exitCode: code,
        activeJobs: poolStats.activeJobs,
        duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
      });

      // Check if worker was already freed (when we received completed/failed message)
      // Only call onJobComplete if worker is still marked as busy (edge case: unexpected exit)
      const workerState = workerPool.getStats().workers.find((w) => w.workerId === workerId);
      if (workerState && workerState.isBusy && workerState.currentJobId === jobId) {
        logger.warn(`Worker ${workerId} exited but was still marked as busy - freeing now`, {
          jobId,
          workerId,
        });
        workerPool.onJobComplete(workerId, jobId);
      }
    });
  } catch (error) {
    // Handle errors in main thread (e.g., DB errors, worker spawn failures)
    const job = await ExportJobModel.findByPk(jobId);
    if (job) {
      const oldStatus = job.status;
      const errorMessage = error.message || String(error);
      await job.update({
        status: 'failed',
        error_message: errorMessage,
        updated_at: new Date(),
      });

      // Audit log for status change
      await logStatusChange(jobId, oldStatus, 'failed', job.report_key);
      await updateReportScheduleJobLogByExportJobId(jobId, {
        status: 'failed',
        completed_at: new Date(),
        error_message: errorMessage,
      });

      logger.error(`Export job ${jobId} failed in main thread`, {
        jobId,
        workerId,
        error: errorMessage,
        stack: error.stack,
        duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
      });

      // Audit log for report job failed (main thread error)
      if (job.report_key) {
        auditService
          .log('REPORT_JOB_FAILED', `Report ${job.report_key} failed for job ${jobId}`)
          .catch((err) => {
            logger.error('Failed to log audit event REPORT_JOB_FAILED', {
              error: err.message,
              jobId,
            });
          });
      }
    }

    activeWorkers.delete(jobId);

    // Notify worker pool that this worker is now available
    workerPool.onJobComplete(workerId, jobId);
  }
};

/**
 * Enqueue a new export job
 *
 * This function is non-blocking - it creates the job record, adds it to the queue,
 * and returns immediately. The job will be processed in the background by the worker pool.
 *
 * @param {Object} payload - Job payload containing email, month, userId, routeVersion, isAdmin
 * @param {string} payload.email - User email
 * @param {string} payload.month - Month filter (optional)
 * @param {string} payload.userId - Optional user ID
 * @param {string} payload.routeVersion - Route version ('v3' or 'v4')
 * @param {boolean} payload.isAdmin - Whether this is an admin job (determines priority queue)
 * @param {Object|number} [options] - Optional options or scheduleId (backward-compatible)
 * @param {number} [options.scheduleId] - Report schedule id (if job created from schedule)
 * @param {string} [options.reportScheduleJobLogId] - Job log id to link (if created)
 * @returns {Promise<string>} job_id - Returns immediately, job processes in background
 */
export const enqueueExportJob = async (payload, options = {}) => {
  const normalizedOptions =
    typeof options === 'number' || typeof options === 'bigint'
      ? { scheduleId: options }
      : options || {};

  const isAdmin = payload?.isAdmin || false;
  const isReportSchedule =
    payload?.isReportSchedule === true || normalizedOptions?.scheduleId != null;

  const reportKeyForJob = payload?.reportKey ?? null;
  const jobTypeForJob = isReportSchedule ? 'SCHEDULED' : payload?.job_type ?? null;

  // Create job record in database with status 'queued'
  const job = await ExportJobModel.create({
    status: 'queued',
    job_type: jobTypeForJob,
    report_key: reportKeyForJob,
    is_data_available: false,
    is_report_schedule: isReportSchedule,
    pending_report: isReportSchedule,
    payload,
  });

  const jobId = job.job_id;

  const poolStats = workerPool.getStats();
  logger.info(`Export job ${jobId} enqueued`, {
    jobId,
    status: 'queued',
    isAdmin,
    isReportSchedule,
    adminQueue: poolStats.queues.admin,
    schedulerQueue: poolStats.queues.scheduler,
    generalQueue: poolStats.queues.general,
    activeJobs: poolStats.activeJobs,
  });

  // Audit log for job creation
  const reportKey = payload.reportKey || null;
  const email = payload.email || null;
  if (reportKey && email) {
    auditService
      .log(
        'EXPORT_JOB_CREATED',
        `Export job ${jobId} created for report ${reportKey} by user ${email}`
      )
      .catch((err) => {
        logger.error('Failed to log audit event EXPORT_JOB_CREATED', { error: err.message, jobId });
      });
  }

  // Create execute function that will be called by worker pool when a worker is available
  // The worker pool will pass the workerId to this function
  const executeFn = async (assignedWorkerId) => {
    await executeExportJob(jobId, assignedWorkerId);
  };

  // Add job to worker pool (non-blocking)
  // Worker pool routes to admin/scheduler/general queues based on flags
  workerPool.enqueue(jobId, executeFn, isAdmin, isReportSchedule);

  // Return immediately - job will process in background
  return jobId;
};

/**
 * Replay queued/running jobs on startup
 * This is called during server initialization for crash recovery
 */
export const replayPendingJobs = async () => {
  try {
    // Find all jobs that are queued or mid-flight
    const pendingJobs = await ExportJobModel.findAll({
      where: {
        status: {
          // These statuses indicate a job that was not fully completed
          // (e.g. server crash while processing)
          [Op.in]: ['queued', 'processing', 'generating_file', 'running'],
        },
      },
      order: [['created_at', 'ASC']], // FIFO ordering
    });

    logger.info(`Found ${pendingJobs.length} pending export jobs to replay`, {
      count: pendingJobs.length,
    });

    // Re-enqueue all pending jobs
    for (const job of pendingJobs) {
      // Reset any in-flight jobs back to queued (they may have crashed mid-run)
      // This includes: running, processing, generating_file
      if (['running', 'processing', 'generating_file'].includes(job.status)) {
        const oldStatus = job.status;
        await job.update({
          status: 'queued',
          updated_at: new Date(),
        });
        logger.info(`Reset in-flight job ${job.job_id} (status=${oldStatus}) to queued for retry`, {
          jobId: job.job_id,
        });

        // Audit log for status change
        await logStatusChange(job.job_id, oldStatus, 'queued', job.report_key);
      }

      // Determine if this is an admin job from payload
      const isAdmin = job.payload?.isAdmin || false;
      const isDataAvailable = job.is_data_available || false;
      const isReportSchedule = job.is_report_schedule || job.payload?.isReportSchedule || false;

      // Create execute function for worker pool
      const executeFn = async (assignedWorkerId) => {
        await executeExportJob(job.job_id, assignedWorkerId);
      };

      // Add to worker pool (non-blocking)
      workerPool.enqueue(job.job_id, executeFn, isAdmin, isReportSchedule);

      logger.info(`Re-enqueued export job ${job.job_id}`, {
        jobId: job.job_id,
        isAdmin,
        isReportSchedule,
        isDataAvailable,
      });
    }

    if (pendingJobs.length > 0) {
      logger.info(`Successfully re-enqueued ${pendingJobs.length} pending export jobs`);
    }
  } catch (error) {
    logger.error('Error replaying pending jobs', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

/**
 * Asynchronously record the final API response for a given export job.
 * Should be called AFTER sending the HTTP response so it never delays the user.
 *
 * @param {string} jobId
 * @param {Object} responsePayload
 */
// (response logging moved to execute_reports_request_logs; export_jobs no longer stores responses)

/**
 * Get job status by job_id
 *
 * @param {string} jobId - The job ID
 * @returns {Promise<Object|null>} Job object or null if not found
 */
export const getJobStatus = async (jobId) => {
  const job = await ExportJobModel.findByPk(jobId);

  if (!job) {
    return null;
  }

  return {
    job_id: job.job_id,
    status: job.status,
    file_path: job.file_path,
    file_name: job.file_name,
    sharepoint_url: job.sharepoint_url,
    error_message: job.error_message,
    is_data_available: job.is_data_available || false,
    created_at: job.created_at,
    updated_at: job.updated_at,
  };
};

/**
 * Get queue statistics (for monitoring/debugging)
 * This is a synchronous, non-blocking operation
 *
 * @returns {Object} Queue statistics
 */
export const getQueueStats = () => {
  const poolStats = workerPool.getStats();

  // Get actual running jobs from activeWorkers map
  const actualRunningJobs = Array.from(activeWorkers.keys());

  // This is a synchronous read operation - no blocking
  return {
    ...poolStats,
    activeWorkers: activeWorkers.size,
    actualRunningJobIds: actualRunningJobs, // Jobs that actually have worker threads running
    workerThreadMapping: Array.from(activeWorkers.entries()).map(([jobId, info]) => ({
      jobId,
      workerId: info.workerId,
    })),
  };
};

/**
 * Gracefully shutdown all workers
 * Call this during server shutdown
 */
export const shutdownWorkers = async () => {
  logger.info(`Shutting down ${activeWorkers.size} active workers...`);

  const shutdownPromises = Array.from(activeWorkers.entries()).map(([jobId, workerInfo]) => {
    return new Promise((resolve) => {
      workerInfo.worker.once('exit', () => {
        logger.info(`Worker for job ${jobId} terminated`);
        resolve();
      });

      workerInfo.worker.terminate();
    });
  });

  await Promise.all(shutdownPromises);
  activeWorkers.clear();

  // Shutdown worker pool
  await workerPool.shutdown();

  logger.info('All workers shut down');
};

//#region [JOB Type and Report Type]
export const setJobTypeAndReportKey = async (jobId, jobType, reportKey, pending_report) => {
  await ExportJobModel.update(
    {
      job_type: jobType,
      pending_report: pending_report,
      report_key: reportKey,
      updated_at: new Date(),
    },
    {
      where: { job_id: jobId },
    }
  );
};

/**
 * Create a completed export job that represents a cache hit (no new generation).
 * This does NOT enqueue any worker; it only records the fact that a cached result was used.
 *
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.reportKey
 * @param {Object} params.filters
 * @param {boolean} params.isAdmin
 * @param {string} params.sharepointUrl
 * @param {string} params.filename
 * @param {boolean} [params.isReportSchedule] - When true, sets pending_report and is_report_schedule on the job (for schedule cache hits)
 * @returns {Promise<string>} job_id
 */
export const createCachedExportJob = async ({
  email,
  reportKey,
  filters = {},
  isAdmin = false,
  sharepointUrl = null,
  filename = null,
  isReportSchedule = false,
}) => {
  const payload = {
    email,
    filters,
    isAdmin,
    from_cache: true,
    reportKey,
    ...(isReportSchedule && { isReportSchedule: true }),
  };

  const job = await ExportJobModel.create({
    status: 'completed',
    job_type: isReportSchedule ? 'SCHEDULE_CACHE' : 'CACHE',
    report_key: reportKey,
    is_data_available: true,
    pending_report: isReportSchedule,
    is_report_schedule: isReportSchedule,
    payload,
    sharepoint_url: sharepointUrl,
    file_name: filename,
  });

  logger.info('Created cached export job record', {
    jobId: job.job_id,
    reportKey,
    email,
    isAdmin,
    filename,
  });

  // Audit log for cached job creation
  auditService
    .log(
      'CACHE_EXPORT_JOB_CREATED',
      `Cache export job ${job.job_id} created for report ${reportKey} by user ${email}`
    )
    .catch((err) => {
      logger.error('Failed to log audit event CACHE_EXPORT_JOB_CREATED', {
        error: err.message,
        jobId: job.job_id,
      });
    });

  return job.job_id;
};

//#endregion [JOB Type and Report Type]
