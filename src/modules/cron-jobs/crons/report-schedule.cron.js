/**
 * Report Schedule Processing Cron
 * Runs periodically (every minute) and triggers execution of any report
 * schedules whose next_run_at timestamp has arrived. Uses
 * schedule.service.processDueSchedules which enqueues export jobs and updates
 * schedule metadata.
 *
 * Enable/disable via site_settings: report_schedule_cron_enabled (section REPORT_SCHEDULER).
 * When disabled, the cron is not scheduled on start and each tick skips execution.
 *
 * GBQ gate: for report_types mapped to gbq_jobs_control (astra_report, daily_call_report,
 * call_and_rcpa_report), a schedule runs only if that job has status=completed and
 * updated_at is today (see utils/gbq-jobs-control-schedule.util.js).
 */
import nodeCron from 'node-cron';
import logger from '../../../utils/logger.js';
import { processDueSchedules } from '../../schedule/services/schedule.service.js';
import { getSiteSettings } from '../../reports/services/site-settings.service.js';

const jobName = 'process-report-schedules';
const timeZone = 'Asia/Kolkata';
const REPORT_SCHEDULE_CRON_ENABLED_KEY = 'report_schedule_cron_enabled';
let cronJobInstance = null;

/**
 * Check if report schedule cron is enabled from site_settings (section REPORT_SCHEDULER).
 * @returns {Promise<boolean>}
 */
const isReportScheduleCronEnabled = async () => {
  try {
    const settings = await getSiteSettings([REPORT_SCHEDULE_CRON_ENABLED_KEY]);
    const value = (settings[REPORT_SCHEDULE_CRON_ENABLED_KEY] || '').trim().toLowerCase();
    return value === '1' || value === 'true';
  } catch (err) {
    logger.warn(`[${jobName}] Failed to read ${REPORT_SCHEDULE_CRON_ENABLED_KEY}, defaulting to disabled`, {
      error: err.message,
    });
    return false;
  }
};

// Start or restart the cron job with fixed one-minute frequency (only if enabled in site_settings)
const startCronJob = async () => {
  try {
    if (cronJobInstance) {
      cronJobInstance.stop();
      cronJobInstance = null;
      logger.info(`[${jobName}] Stopped existing cron job to update schedule`);
    }

    const enabled = await isReportScheduleCronEnabled();
    if (!enabled) {
      logger.info(`[${jobName}] Cron is disabled in site_settings (${REPORT_SCHEDULE_CRON_ENABLED_KEY}), not scheduling`);
      return;
    }

    const cronExpression = '*/1 * * * *'; // every minute

    cronJobInstance = nodeCron.schedule(
      cronExpression,
      async () => {
        const stillEnabled = await isReportScheduleCronEnabled();
        if (!stillEnabled) {
          logger.info(`[${jobName}] Cron disabled in site_settings, skipping this tick`);
          return;
        }

        logger.info(`[${jobName}] Cron trigger received`, {
          cronExpression,
          trigger: 'cron',
        });

        try {
          const result = await processDueSchedules();
          logger.info(`[${jobName}] Cron job completed`, {
            processed: result.processed,
          });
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

export const restartCronJob = async () => {
  logger.info(`[${jobName}] Restarting cron job with updated settings`);
  await startCronJob();
};

export const initializeCronJob = async () => {
  logger.info(`[${jobName}] Initializing cron job`);
  await startCronJob();
};

export const stopCronJob = () => {
  if (cronJobInstance) {
    cronJobInstance.stop();
    cronJobInstance = null;
    logger.info(`[${jobName}] Cron job stopped`);
  }
};

export const getCronJobStatus = () => ({
  isRunning: cronJobInstance !== null,
  jobName,
  timeZone,
});
