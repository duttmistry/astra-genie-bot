/**
 * Cron: Refresh Daily Call Detail Report materialized view.
 * Uses createDailyCallDetailReportS3MV (S3), then seeds admin cache for daily_call_report.
 */

import { createDailyCallDetailReportS3MV } from '../services/mv-daily-call-detail-report-s3.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-daily-call-detail-report-mv';
const cronTime = process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_TIME || '0 0 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'daily_call_report',
  cronTime,
  enabledEnvKey: 'DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED',
  run: async () => {
    const data = await createDailyCallDetailReportS3MV();
    if (!data?.success) {
      throw new Error(data?.message || 'Daily Call Detail Report MV refresh failed');
    }
    return data;
  },
  buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
  afterRun: () => seedAdminRequestCacheForReports(['daily_call_report']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["daily_call_report"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["daily_call_report"]',
});
