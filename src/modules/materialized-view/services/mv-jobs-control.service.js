/**
 * Service for MV jobs control table (mv_jobs_control).
 * One row per report: status SCHEDULED | RUNNING | COMPLETED | FAILED.
 * Ensures cron jobs do not overlap for the same report; execution is auditable.
 */

import db from '../../../models/index.js';
import logger from '../../../utils/logger.js';

const STATUS = Object.freeze({
  SCHEDULED: 'SCHEDULED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
});

/**
 * Get or create the control row for a report.
 * @param {Object} params
 * @param {string} params.reportKey
 * @param {string} params.cronName
 * @param {string} params.scheduleExpression
 * @returns {Promise<import('../../../models/MvJobsControl').default|null>}
 */
export const getOrCreateJob = async ({ reportKey, cronName, scheduleExpression }) => {
  try {
    let job = await db.MvJobsControl.findOne({ where: { report_key: reportKey } });

    // If job already exists, keep status but keep schedule_expression in sync with current config (env-driven).
    if (job) {
      if (scheduleExpression && job.schedule_expression !== scheduleExpression) {
        const now = new Date();
        await job.update({
          schedule_expression: scheduleExpression,
          updated_at: now,
        });
      }
      return job;
    }

    // Create fresh control row when missing.
    return await db.MvJobsControl.create({
      report_key: reportKey,
      cron_name: cronName,
      schedule_expression: scheduleExpression,
      status: STATUS.SCHEDULED,
      is_active: true,
    });
  } catch (err) {
    logger.error('getOrCreateJob failed', { reportKey, error: err?.message });
    return null;
  }
};

/**
 * Try to acquire run for this report. Only non-RUNNING statuses (SCHEDULED, COMPLETED, FAILED) can acquire.
 * RUNNING is excluded: if status is RUNNING, returns false so cron/API do not start a new run.
 * On success, sets status to RUNNING and last_run_at to now.
 * @param {Object} params
 * @param {string} params.reportKey
 * @param {'cron' | 'api'} [params.triggerType] - 'cron' or 'api'
 * @returns {Promise<boolean>} true if acquired, false if already RUNNING or job not found
 */
export const tryAcquireRun = async ({ reportKey, triggerType = 'cron' }) => {
  try {
    const job = await db.MvJobsControl.findOne({ where: { report_key: reportKey } });
    if (!job) return false;
    if (job.status === STATUS.RUNNING) return false;

    const now = new Date();
    const [rows] = await db.MvJobsControl.update(
      {
        status: STATUS.RUNNING,
        last_run_at: now,
        error_message: null,
        last_trigger_type: triggerType,
        updated_at: now,
      },
      {
        where: {
          report_key: reportKey,
          status: { [db.Sequelize.Op.ne]: STATUS.RUNNING },
        },
      }
    );
    const acquired = rows > 0;
    if (acquired) {
      logger.info('MvJobsControl: run acquired', { reportKey, triggerType });
    } else {
      logger.warn('MvJobsControl: run not acquired (already RUNNING)', { reportKey });
    }
    return acquired;
  } catch (err) {
    logger.error('tryAcquireRun failed', { reportKey, error: err?.message, stack: err?.stack });
    return false;
  }
};

/**
 * Set job to COMPLETED and record duration. Call only after successful MV refresh.
 * Only transitions RUNNING → COMPLETED so we do not overwrite FAILED or other statuses.
 * @param {Object} params
 * @param {string} params.reportKey
 * @param {number} [params.executionDurationMs]
 */
export const setCompleted = async ({ reportKey, executionDurationMs = null }) => {
  try {
    const now = new Date();
    await db.MvJobsControl.update(
      {
        status: STATUS.COMPLETED,
        last_success_at: now,
        execution_duration_ms: executionDurationMs,
        error_message: null,
        updated_at: now,
      },
      {
        where: {
          report_key: reportKey,
          status: STATUS.RUNNING,
        },
      }
    );
    logger.info('MvJobsControl: set completed', { reportKey, executionDurationMs });
  } catch (err) {
    logger.error('setCompleted failed', { reportKey, error: err?.message, stack: err?.stack });
  }
};

/**
 * Set job to FAILED and record error. Call when MV refresh or API run fails.
 * Only transitions RUNNING → FAILED so we do not overwrite COMPLETED or other statuses.
 * @param {Object} params
 * @param {string} params.reportKey
 * @param {string} [params.errorMessage]
 * @param {number} [params.executionDurationMs]
 * @returns {Promise<number>} number of rows updated (1 when RUNNING→FAILED, 0 if row was not RUNNING)
 */
export const setFailed = async ({ reportKey, errorMessage = null, executionDurationMs = null }) => {
  try {
    const now = new Date();
    const [rowsUpdated] = await db.MvJobsControl.update(
      {
        status: STATUS.FAILED,
        error_message: errorMessage,
        execution_duration_ms: executionDurationMs,
        updated_at: now,
      },
      {
        where: {
          report_key: reportKey,
          status: STATUS.RUNNING,
        },
      }
    );
    if (rowsUpdated === 0) {
      logger.warn('MvJobsControl: setFailed had no effect (row not RUNNING)', { reportKey });
    } else {
      logger.error('MvJobsControl: set failed', {
        reportKey,
        errorMessage: errorMessage ?? undefined,
        executionDurationMs: executionDurationMs ?? undefined,
      });
    }
    return rowsUpdated;
  } catch (err) {
    logger.error('setFailed failed', { reportKey, error: err?.message, stack: err?.stack });
    return 0;
  }
};

/**
 * Update next_run_at for a report's job.
 * @param {Object} params
 * @param {string} params.reportKey
 * @param {Date} params.nextRunAt
 */
export const setNextRun = async ({ reportKey, nextRunAt }) => {
  try {
    const now = new Date();
    await db.MvJobsControl.update(
      {
        next_run_at: nextRunAt,
        updated_at: now,
      },
      { where: { report_key: reportKey } }
    );
  } catch (err) {
    logger.error('setNextRun failed', { reportKey, error: err?.message });
  }
};

/**
 * Check if this report already ran successfully today (based on last_success_at only, not status).
 * Used by mv-refresh cron to skip when already ran today.
 * @param {string} reportKey
 * @returns {Promise<boolean>}
 */
export const hasRunSuccessToday = async (reportKey) => {
  try {
    const job = await db.MvJobsControl.findOne({ where: { report_key: reportKey } });
    if (!job || !job.last_success_at) return false;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const t = new Date(job.last_success_at);
    return t >= start && t <= end;
  } catch (err) {
    logger.error('hasRunSuccessToday failed', { reportKey, error: err?.message });
    return false;
  }
};

export const MV_JOB_STATUS = STATUS;
