/**
 * Slow Report Expiration Cron Job
 * Periodically checks and expires slow path export jobs that exceed the configured timeout
 * 
 * Features:
 * - Configurable expiry timeout (from site_settings: slow_report_expiry_minutes)
 * - Configurable cron frequency (from site_settings: slow_report_expiry_cron_frequency_minutes)
 * - Enable/disable toggle (from site_settings: slow_report_expiry_cron_enabled)
 * - Dynamic schedule updates (re-schedules when settings change)
 */
import nodeCron from 'node-cron';
import logger from '../../../utils/logger.js';
import {
  expireOldJobs,
  isCronEnabled,
  getCronFrequencyMinutes,
} from '../../../services/export-job-expiration.service.js';

const jobName = 'expire-slow-reports';
const timeZone = 'Asia/Kolkata';
let cronJobInstance = null;

/**
 * Convert minutes to cron expression
 * @param {number} minutes - Frequency in minutes
 * @returns {string} Cron expression
 */
const minutesToCronExpression = (minutes) => {
  if (minutes <= 0) {
    throw new Error('Cron frequency must be greater than 0');
  }
  // Cron format: minute hour day month weekday
  // "*/N * * * *" means every N minutes
  return `*/${minutes} * * * *`;
};

/**
 * Start or restart the cron job with current settings
 */
const startCronJob = async () => {
  try {
    // Stop existing cron job if running
    if (cronJobInstance) {
      cronJobInstance.stop();
      cronJobInstance = null;
      logger.info(`[${jobName}] Stopped existing cron job to update schedule`);
    }

    // Check if cron is enabled
    const enabled = await isCronEnabled();
    if (!enabled) {
      logger.info(`[${jobName}] Cron job is disabled in site_settings`);
      return;
    }

    // Get cron frequency
    const frequencyMinutes = await getCronFrequencyMinutes();
    const cronExpression = minutesToCronExpression(frequencyMinutes);

    // Create and schedule cron job
    cronJobInstance = nodeCron.schedule(
      cronExpression,
      async () => {
        logger.info(`[${jobName}] Cron trigger received`, {
          frequencyMinutes,
          cronExpression,
          trigger: 'cron',
        });

        try {
          // Double-check if still enabled (in case it was disabled during execution)
          const stillEnabled = await isCronEnabled();
          if (!stillEnabled) {
            logger.info(`[${jobName}] Cron job disabled during execution, skipping`);
            return;
          }

          // Execute expiration
          const result = await expireOldJobs();

          if (result.success) {
            logger.info(`[${jobName}] Cron job completed successfully`, {
              expiredCount: result.expiredCount,
              timeoutMinutes: result.timeoutMinutes,
            });
          } else {
            logger.error(`[${jobName}] Cron job completed with errors`, {
              error: result.error,
            });
          }
        } catch (error) {
          logger.error(`[${jobName}] Cron job execution failed`, {
            error: error.message,
            stack: error.stack,
          });
        }
      },
      {
        scheduled: true,
        timezone: timeZone,
      }
    );

    logger.info(`[${jobName}] Cron job scheduled successfully`, {
      frequencyMinutes,
      cronExpression,
      timeZone,
    });
  } catch (error) {
    logger.error(`[${jobName}] Error starting cron job`, {
      error: error.message,
      stack: error.stack,
    });
  }
};

/**
 * Stop the cron job
 */
const stopCronJob = () => {
  if (cronJobInstance) {
    cronJobInstance.stop();
    cronJobInstance = null;
    logger.info(`[${jobName}] Cron job stopped`);
  }
};

/**
 * Restart the cron job (useful when settings change)
 */
export const restartCronJob = async () => {
  logger.info(`[${jobName}] Restarting cron job with updated settings`);
  await startCronJob();
};

/**
 * Initialize and start the cron job
 * This should be called on server startup
 */
export const initializeCronJob = async () => {
  logger.info(`[${jobName}] Initializing cron job`);
  await startCronJob();
};

/**
 * Get current cron job status
 */
export const getCronJobStatus = () => {
  return {
    isRunning: cronJobInstance !== null,
    jobName,
    timeZone,
  };
};

// Export for manual control if needed
export { startCronJob, stopCronJob };

