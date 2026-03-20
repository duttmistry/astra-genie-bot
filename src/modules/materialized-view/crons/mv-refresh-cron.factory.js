/**
 * Factory for materialized-view refresh cron jobs.
 * One independent cron per report; execution status in mv_jobs_control (SCHEDULED | RUNNING | COMPLETED | FAILED).
 * Cron jobs do not overlap for the same report: if status is RUNNING, job is skipped with audit.
 * Cache invalidation (afterRun) runs only after successful MV refresh.
 *
 * @param {Object} config
 * @param {string} config.jobName - Cron job name (e.g. 'refresh-astra-report-mv')
 * @param {string} config.reportKey - Report key (e.g. 'astra_report', 'sample_and_promo')
 * @param {string} config.cronTime - Cron schedule expression (e.g. '0 0 * * *')
 * @param {string} config.enabledEnvKey - Env var for enable flag (e.g. 'ASTRA_REPORT_MV_CRON_ENABLED')
 * @param {() => Promise<*>} config.run - Async function that runs the MV refresh, returns data for buildDetails
 * @param {(data: *) => string} config.buildDetails - (data) => string for audit "completed" message
 * @param {(data: *) => Promise<void>} [config.afterRun] - Optional. Runs after run() succeeds (e.g. cache seed). Failures logged/audited only.
 * @param {string} [config.afterRunSuccessLabel] - Optional. Log message when afterRun succeeds.
 * @param {string} [config.afterRunFailureAuditMessage] - Optional. Audit message prefix when afterRun fails.
 */

import dayjs from 'dayjs';
import nodeCron from 'node-cron';
import cronParser from 'cron-parser';
import auditService from '../../../utils/audit.service.js';
import logger from '../../../utils/logger.js';
import {
  getOrCreateJob,
  tryAcquireRun,
  setCompleted,
  setFailed,
  setNextRun,
  hasRunSuccessToday,
} from '../services/mv-jobs-control.service.js';

const timeZone = 'Asia/Kolkata';

const audit = (event, message) =>
  auditService
    .log(event, message)
    .catch((err) => logger.error(`Failed to log audit event ${event}`, { error: err.message }));

export const createMvRefreshCron = ({
  jobName,
  reportKey,
  cronTime,
  enabledEnvKey,
  run,
  buildDetails,
  afterRun,
  afterRunSuccessLabel,
  afterRunFailureAuditMessage,
}) => {
  const isEnabled = () => {
    const raw = process.env[enabledEnvKey];
    if (raw === undefined || raw === null || raw === '') return false;
    return raw === '1' || raw === 1 || String(raw).trim() === '1';
  };

  const computeNextRunDate = () => {
    try {
      const interval = cronParser.parseExpression(cronTime, { tz: timeZone });
      return interval.next().toDate();
    } catch (err) {
      logger.error(`Failed to compute next_run_at for ${jobName}`, {
        error: err?.message,
      });
      return null;
    }
  };

  // Ensure control row exists for this report (one row per report in mv_jobs_control)
  getOrCreateJob({
    reportKey,
    cronName: jobName,
    scheduleExpression: cronTime,
  }).catch((err) => logger.error(`getOrCreateJob failed for ${jobName}`, { error: err?.message }));

  const task = nodeCron.schedule(
    cronTime,
    async () => {
      const startMs = Date.now();
      try {
        if (!isEnabled()) {
          return;
        }

        // Skip if report already ran successfully today (condition on last_success_at, not status)
        const alreadyRanToday = await hasRunSuccessToday(reportKey);
        if (alreadyRanToday) {
          audit(
            'MV_REFRESH_CRON_SKIPPED',
            `Materialized view refresh cron job ${jobName} skipped. Reason: Report already ran successfully today (last_success_at).`
          );
          logger.info(
            `[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Skipped - already ran successfully today for report ${reportKey}`
          );
          return;
        }

        // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
        const acquired = await tryAcquireRun({ reportKey, triggerType: 'cron' });
        if (!acquired) {
          audit(
            'MV_REFRESH_CRON_SKIPPED',
            `Materialized view refresh cron job ${jobName} skipped. Reason: Another run is already RUNNING for this report.`
          );
          logger.info(
            `[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Skipped - already RUNNING for report ${reportKey}`
          );
          return;
        }
        audit('MV_REFRESH_CRON_STARTED', `Materialized view refresh cron job ${jobName} started`);
        logger.info(`[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Job started`);

        const data = await run();
        const details = buildDetails(data);
        const executionDurationMs = Date.now() - startMs;

        await setCompleted({ reportKey, executionDurationMs });

        audit(
          'MV_REFRESH_CRON_COMPLETED',
          `Materialized view refresh cron job ${jobName} completed. ${details}`
        );
        logger.info(`[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Job completed`, {
          data,
          executionDurationMs,
        });

        if (typeof afterRun === 'function') {
          try {
            await Promise.resolve(afterRun(data));
            if (afterRunSuccessLabel) {
              logger.info(
                `[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: ${afterRunSuccessLabel}`
              );
            }
          } catch (afterErr) {
            const afterMsg = afterErr?.message || String(afterErr);
            logger.error(
              `[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Post-refresh step failed - ${afterMsg}`,
              { error: afterMsg, stack: afterErr?.stack }
            );
            const auditMessage = afterRunFailureAuditMessage
              ? `${afterRunFailureAuditMessage}: ${afterMsg}`
              : `Post-refresh step failed for cron ${jobName}: ${afterMsg}`;
            audit('API_FAILURE', auditMessage);
          }
        }
      } catch (err) {
        const errMsg = err?.message || String(err);
        const executionDurationMs = Date.now() - startMs;
        await setFailed({ reportKey, errorMessage: errMsg, executionDurationMs });
        logger.error(
          `[${dayjs().format('DD-MM-YYYY HH:mm:ss')}] ${jobName}: Job failed - ${errMsg}`,
          {
            error: errMsg,
            stack: err?.stack,
          }
        );
        audit(
          'MV_REFRESH_CRON_FAILED',
          `Materialized view refresh cron job ${jobName} failed. Error: ${errMsg}`
        );
      } finally {
        // Update next_run_at based on cron schedule
        const next = computeNextRunDate();
        if (next) {
          await setNextRun({ reportKey, nextRunAt: next });
        }
      }
    },
    { timezone: timeZone }
  );

  if (isEnabled()) {
    logger.info(`Cron "${jobName}" scheduled at ${cronTime} (${timeZone})`);

    // Set initial next_run_at when cron is scheduled
    Promise.resolve()
      .then(async () => {
        const next = computeNextRunDate();
        if (next) {
          await setNextRun({ reportKey, nextRunAt: next });
        }
      })
      .catch(() => {});
  }
};
