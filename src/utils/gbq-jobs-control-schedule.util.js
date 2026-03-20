/**
 * GBQ Jobs Control – schedule report gate
 *
 * Maps report_key (schedule report_type) to gbq_jobs_control.job_name.
 * Used by report schedule cron: run a scheduled report only if the corresponding
 * GBQ job has status = completed and updated_at is today (otherwise skip for today).
 */

import db from '../models/index.js';

/** report_key (schedule report_type) → gbq_jobs_control.job_name */
export const REPORT_KEY_TO_GBQ_JOB_NAME = {
  astra_report: 'ASTRA_GENIE_UAT_ASTRA_REPORT',
  daily_call_report: 'ASTRA_GENIE_UAT_CALL_DETAIL',
  call_and_rcpa_report: 'ASTRA_GENIE_UAT_CALL_RCPA',
};

/**
 * Get gbq_jobs_control job_name for a schedule report_key (report_type).
 * @param {string} reportKey - e.g. 'astra_report', 'daily_call_report', 'call_and_rcpa_report'
 * @returns {string|null} job_name or null if no mapping
 */
export function getGbqJobNameForReportKey(reportKey) {
  if (!reportKey || typeof reportKey !== 'string') return null;
  const key = reportKey.trim().toLowerCase();
  return REPORT_KEY_TO_GBQ_JOB_NAME[key] ?? null;
}

/**
 * Today start/end in server local time (for updated_at comparison).
 */
function getTodayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Check if the scheduled report can run today based on gbq_jobs_control.
 * - If report_key has no mapping → returns true (no gate).
 * - If report_key maps to a job_name → returns true only when the latest run for that job
 *   has job_status = completed (case-insensitive) and updated_at is today.
 * @param {string} reportKey - schedule report_type (e.g. astra_report, daily_call_report, call_and_rcpa_report)
 * @returns {Promise<boolean>}
 */
export async function isGbqJobReadyForScheduleReport(reportKey) {
  const jobName = getGbqJobNameForReportKey(reportKey);
  if (!jobName) {
    return true;
  }

  const latest = await db.GbqJobsControl.findOne({
    where: { job_name: jobName },
    order: [['run_id', 'DESC']],
  });

  if (!latest) {
    return false;
  }

  const status = (latest.job_status || '').toString().toUpperCase();
  if (status !== 'COMPLETED') {
    return false;
  }

  const { start, end } = getTodayRange();
  const updatedAt = latest.updated_at ? new Date(latest.updated_at) : null;
  if (!updatedAt || updatedAt < start || updatedAt > end) {
    return false;
  }

  return true;
}
