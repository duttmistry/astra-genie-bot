/**
 * Service for the 8-minute GBQ trigger cron:
 * - Check gbq_jobs_control for job_name, created_at=today, job_status=COMPLETED
 * - Check mv_jobs_control so we don't re-run a report that already ran today
 * - Run the 4 MV refresh jobs in order (astra_report → sample_and_promo → daily_call_report → call_and_rcpa_report)
 */

import db from '../../../models/index.js';
import { Op } from 'sequelize';
import logger from '../../../utils/logger.js';
import { getSiteSettings } from '../../../modules/reports/services/site-settings.service.js';
import { tryAcquireRun, setCompleted, setFailed } from './mv-jobs-control.service.js';
import { refreshMaterializedViewsService } from './mv-astra-report.service.js';
import { createSampleAndPromoReportMV } from './mv-sample-and-promo-report.service.js';
import { createDailyCallDetailReportMV } from './mv-daily-call-detail-report.service.js';
import { createCallAndRcpaStatusReportMV } from './mv-call-and-rcpa-status-report.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createCampaignReportS3MV } from './mv-campaign-report-s3.service.js';

const GBQ_TRIGGER_KEYS = [
  'mv_gbq_trigger_cron_enabled',
  'mv_gbq_trigger_job_config',
  'mv_gbq_trigger_job_name', // legacy: single job_name → run all 4 MVs
  'mv_gbq_trigger_interval_minutes',
];

/** All MV report keys in default order (used when config uses legacy single job_name). */
const ALL_MV_REPORTS = [
  'astra_report',
  'sample_and_promo',
  'daily_call_report',
  'call_and_rcpa_report',
  'campaign_detail',
];

/**
 * Parse job config from site_settings. Returns array of { job_name: string, mv_reports: string[] }.
 * Supports: mv_gbq_trigger_job_config (JSON array) or legacy mv_gbq_trigger_job_name (string → all 4 MVs).
 * @param {Object} settings - from getGbqTriggerSettings()
 * @returns {{ job_name: string, mv_reports: string[] }[]}
 */
const parseJobConfig = (settings) => {
  const configRaw = (settings.mv_gbq_trigger_job_config || '').trim();
  if (configRaw) {
    try {
      const parsed = JSON.parse(configRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter(
            (item) =>
              item &&
              typeof item.job_name === 'string' &&
              Array.isArray(item.mv_reports) &&
              item.mv_reports.length > 0
          )
          .map((item) => ({
            job_name: String(item.job_name).trim(),
            mv_reports: item.mv_reports.map((r) => String(r).trim()).filter(Boolean),
          }));
      }
    } catch (e) {
      logger.warn(
        'GBQ-trigger: invalid mv_gbq_trigger_job_config JSON, falling back to legacy job_name',
        {
          error: e?.message,
        }
      );
    }
  }
  const legacyName = (settings.mv_gbq_trigger_job_name || '').trim();
  if (legacyName) {
    return [{ job_name: legacyName, mv_reports: [...ALL_MV_REPORTS] }];
  }
  return [];
};

/**
 * Get today start and end in server time (for date comparison).
 */
const getTodayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

/**
 * Read GBQ trigger settings from site_settings.
 * @returns {Promise<Object>}
 */
export const getGbqTriggerSettings = async () => {
  try {
    const map = await getSiteSettings(GBQ_TRIGGER_KEYS);
    const settings = map || {};
    const enabled =
      settings.mv_gbq_trigger_cron_enabled === '1' ||
      settings.mv_gbq_trigger_cron_enabled === 'true';
    let intervalMinutes = 8;
    const n = parseInt(settings.mv_gbq_trigger_interval_minutes, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 59) intervalMinutes = n;
    const hasJobConfig =
      (settings.mv_gbq_trigger_job_config || '').trim().length > 0 ||
      (settings.mv_gbq_trigger_job_name || '').trim().length > 0;
    logger.info('GBQ-trigger MV: getGbqTriggerSettings', {
      mv_gbq_trigger_cron_enabled: String(settings.mv_gbq_trigger_cron_enabled ?? ''),
      mv_gbq_trigger_interval_minutes: intervalMinutes,
      hasJobConfig,
    });
    return settings;
  } catch (err) {
    logger.error('GBQ-trigger MV: getGbqTriggerSettings failed', {
      error: err?.message,
      stack: err?.stack,
    });
    throw err;
  }
};

/**
 * Check if gbq_jobs_control has a row with job_name, created_at = today, and job_status = 'COMPLETED'.
 * @param {string} jobName
 * @returns {Promise<boolean>}
 */
export const hasGbqJobCompletedToday = async (jobName) => {
  const { start, end } = getTodayRange();
  const count = await db.GbqJobsControl.count({
    where: {
      job_name: jobName,
      created_at: { [Op.gte]: start, [Op.lte]: end },
      job_status: { [Op.iLike]: 'COMPLETED' },
    },
  });
  return count > 0;
};

/**
 * Check if this MV report already ran successfully today (last_success_at is today).
 * @param {string} reportKey
 * @returns {Promise<boolean>}
 */
export const hasMvReportRunToday = async (reportKey) => {
  const job = await db.MvJobsControl.findOne({ where: { report_key: reportKey } });
  if (!job || !job.last_success_at) return false;
  const { start, end } = getTodayRange();
  const t = new Date(job.last_success_at);
  return t >= start && t <= end;
};

/**
 * Run a single report's MV refresh (acquire, run, complete/fail, seed cache).
 * @param {string} reportKey
 * @returns {Promise<{ success: boolean, error?: string }>}
 */
export const runReportRefreshForTrigger = async (reportKey) => {
  const configs = {
    astra_report: {
      run: () => refreshMaterializedViewsService({ calledFromCron: true }),
      seed: () => seedAdminRequestCacheForReports(['astra_report']),
    },
    sample_and_promo: {
      run: async () => {
        const data = await createSampleAndPromoReportMV();
        if (!data?.success)
          throw new Error(data?.message || 'Sample and Promo Report MV refresh failed');
        return data;
      },
      seed: () => seedAdminRequestCacheForReports(['sample_and_promo']),
    },
    daily_call_report: {
      run: async () => {
        const data = await createDailyCallDetailReportMV();
        if (!data?.success)
          throw new Error(data?.message || 'Daily Call Detail Report MV refresh failed');
        return data;
      },
      seed: () => seedAdminRequestCacheForReports(['daily_call_report']),
    },
    call_and_rcpa_report: {
      run: async () => {
        const data = await createCallAndRcpaStatusReportMV();
        if (!data?.success)
          throw new Error(data?.message || 'Call and RCPA Status Report MV refresh failed');
        return data;
      },
      seed: () => seedAdminRequestCacheForReports(['call_and_rcpa_report']),
    },
    campaign_detail: {
      run: async () => {
        // For campaign_detail, we run the same refresh as the on-demand API, which also refreshes the underlying GBQ MV.
        // This is because campaign_detail doesn't have its own separate MV refresh function like the other 4 reports do.
        await createCampaignReportS3MV();
        return { success: true };
      },
      seed: () => seedAdminRequestCacheForReports(['campaign_detail']),
    },
  };

  const config = configs[reportKey];
  if (!config) return { success: false, error: `Unknown reportKey: ${reportKey}` };

  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'cron' });
  if (!acquired) {
    logger.warn(`GBQ-trigger MV: could not acquire run for ${reportKey} (already RUNNING)`);
    return { success: false, error: `Could not acquire run for ${reportKey} (already RUNNING)` };
  }

  const startMs = Date.now();
  try {
    await config.run();
    await setCompleted({ reportKey, executionDurationMs: Date.now() - startMs });
    try {
      await config.seed();
    } catch (seedErr) {
      logger.warn(`GBQ-trigger MV: post-refresh seed failed for ${reportKey}`, {
        error: seedErr?.message,
      });
    }
    return { success: true };
  } catch (err) {
    logger.error(`GBQ-trigger MV: runReportRefreshForTrigger failed for ${reportKey}`, {
      error: err?.message,
      stack: err?.stack,
    });
    await setFailed({
      reportKey,
      errorMessage: err?.message || String(err),
      executionDurationMs: Date.now() - startMs,
    });
    return { success: false, error: err?.message || String(err) };
  }
};

/**
 * Run MV reports according to job config: for each config entry where that job_name is completed today in gbq_jobs_control,
 * run only that entry's mv_reports (in order), skipping any report that already ran today in mv_jobs_control.
 * @param {Object} settings - from getGbqTriggerSettings()
 * @returns {Promise<{ ran: string[], skipped: string[], matchedJobs: string[], failed?: string }>}
 */
export const runMvRefreshesIfNotRunToday = async (settings) => {
  const ran = [];
  const skipped = [];
  const matchedJobs = [];
  const configList = parseJobConfig(settings);
  const enabled =
    settings.mv_gbq_trigger_cron_enabled === '1' || settings.mv_gbq_trigger_cron_enabled === 'true';
  let intervalMinutes = 8;
  const n = parseInt(settings.mv_gbq_trigger_interval_minutes, 10);
  if (Number.isFinite(n) && n >= 1 && n <= 59) intervalMinutes = n;
  logger.info('GBQ-trigger MV: runMvRefreshesIfNotRunToday start', {
    mv_gbq_trigger_cron_enabled: String(settings.mv_gbq_trigger_cron_enabled ?? ''),
    mv_gbq_trigger_interval_minutes: intervalMinutes,
    configEntries: configList.length,
  });

  if (configList.length === 0) {
    logger.info(
      'GBQ-trigger MV: no job config (mv_gbq_trigger_job_config or mv_gbq_trigger_job_name)'
    );
    return { ran, skipped, matchedJobs };
  }

  for (const config of configList) {
    const completedToday = await hasGbqJobCompletedToday(config.job_name);
    if (!completedToday) continue;

    matchedJobs.push(config.job_name);
    logger.info(
      `GBQ-trigger MV: job "${config.job_name}" completed today; running mv_reports: ${config.mv_reports.join(', ')}`
    );

    for (const reportKey of config.mv_reports) {
      const alreadyRun = await hasMvReportRunToday(reportKey);
      if (alreadyRun) {
        skipped.push(reportKey);
        logger.info(`GBQ-trigger MV: skip ${reportKey} (already run today)`);
        continue;
      }

      const result = await runReportRefreshForTrigger(reportKey);
      if (result.success) {
        ran.push(reportKey);
        logger.info(`GBQ-trigger MV: ran ${reportKey} successfully`);
      } else {
        logger.error(`GBQ-trigger MV: ${reportKey} failed`, { error: result.error });
        return { ran, skipped, matchedJobs, failed: result.error };
      }
    }
  }

  if (matchedJobs.length === 0) {
    logger.info('GBQ-trigger MV: no gbq job from config completed today');
  }

  return { ran, skipped, matchedJobs };
};
