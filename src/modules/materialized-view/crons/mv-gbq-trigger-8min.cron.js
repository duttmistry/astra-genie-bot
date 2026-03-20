/**
 * Cron: Runs every 1 minute and reads site_settings on each tick so changes (enabled, job_config, interval)
 * take effect without restart. Only executes the GBQ check + MV run when interval_minutes have passed since last run.
 * 1) Reads mv_gbq_trigger_job_config (JSON array of { job_name, mv_reports }) from site_settings.
 * 2) For each config entry: if gbq_jobs_control has that job_name with created_at=today, job_status=COMPLETED, runs only that entry's mv_reports.
 * 3) Uses mv_jobs_control: if a report already ran today (last_success_at is today), it is skipped.
 */

import nodeCron from 'node-cron';
import logger from '../../../utils/logger.js';
import {
  getGbqTriggerSettings,
  runMvRefreshesIfNotRunToday,
} from '../services/gbq-trigger-mv.service.js';

const JOB_NAME = 'mv-gbq-trigger-8min';
const TIMEZONE = 'Asia/Kolkata';
const DEFAULT_INTERVAL_MINUTES = 8;
const TICK_CRON = '*/50 * * * *'; // every 1 minute - so we always read fresh site_settings
let cronJobInstance = null;
let lastRunAt = null;

/**
 * Task run by the cron. Reads site_settings every tick; only runs GBQ+MV logic when interval has elapsed.
 */
const run = async () => {
  try {
    const settings = await getGbqTriggerSettings();
    const enabled =
      settings.mv_gbq_trigger_cron_enabled === '1' ||
      settings.mv_gbq_trigger_cron_enabled === 'true';
    const rawInterval = settings.mv_gbq_trigger_interval_minutes;
    let intervalMinutes = DEFAULT_INTERVAL_MINUTES;
    const n = parseInt(rawInterval, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 59) intervalMinutes = n;

    if (!enabled) {
      lastRunAt = null;
      logger.info(`[${JOB_NAME}] Tick skipped: cron disabled`, {
        cron_schedule: TICK_CRON,
        mv_gbq_trigger_cron_enabled: String(settings.mv_gbq_trigger_cron_enabled ?? ''),
        mv_gbq_trigger_interval_minutes: intervalMinutes,
      });
      return;
    }

    const now = Date.now();
    const intervalMs = intervalMinutes * 60 * 1000;
    if (lastRunAt !== null && now - lastRunAt < intervalMs) {
      const nextRunInMs = intervalMs - (now - lastRunAt);
      logger.info(`[${JOB_NAME}] Tick skipped: interval not elapsed`, {
        cron_schedule: TICK_CRON,
        mv_gbq_trigger_cron_enabled: 'true',
        mv_gbq_trigger_interval_minutes: intervalMinutes,
        next_run_in_seconds: Math.round(nextRunInMs / 1000),
      });
      return;
    }
    lastRunAt = now;

    logger.info(`[${JOB_NAME}] Executing GBQ+MV run`, {
      cron_schedule: TICK_CRON,
      mv_gbq_trigger_cron_enabled: 'true',
      mv_gbq_trigger_interval_minutes: intervalMinutes,
    });

    const result = await runMvRefreshesIfNotRunToday(settings);
    logger.info(`[${JOB_NAME}] Done`, {
      matchedJobs: result.matchedJobs,
      ran: result.ran,
      skipped: result.skipped,
      failed: result.failed,
    });
    if (result.failed) {
      logger.error(`[${JOB_NAME}] Chain failed at a report`, { error: result.failed });
    }
  } catch (err) {
    logger.error(`[${JOB_NAME}] Error`, {
      error: err?.message,
      stack: err?.stack,
      cron_schedule: TICK_CRON,
    });
  }
};

/**
 * Start the cron. Runs every 1 minute; interval and other settings read from site_settings each tick.
 */
export const startMvGbqTrigger8MinCron = async () => {
  if (cronJobInstance) {
    cronJobInstance.stop();
    cronJobInstance = null;
  }
  lastRunAt = null;

  cronJobInstance = nodeCron.schedule(TICK_CRON, run, { timezone: TIMEZONE });
  logger.info(`[${JOB_NAME}] Cron started`, {
    cron_schedule: TICK_CRON,
    timezone: TIMEZONE,
    message:
      'mv_gbq_trigger_interval_minutes and mv_gbq_trigger_cron_enabled read from site_settings each tick',
  });
};

/**
 * Stop the cron.
 */
export const stopMvGbqTrigger8MinCron = () => {
  if (cronJobInstance) {
    cronJobInstance.stop();
    cronJobInstance = null;
    logger.info(`[${JOB_NAME}] Stopped`, { cron_schedule: TICK_CRON });
  }
};
