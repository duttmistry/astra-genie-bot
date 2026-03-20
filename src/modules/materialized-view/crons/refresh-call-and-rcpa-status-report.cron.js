/**
 * Cron: Refresh Call and RCPA Status Report materialized view.
 * Uses createCallAndRcpaStatusReportS3MV (S3), then seeds admin cache for call_and_rcpa_report.
 */

import { createCallAndRcpaStatusReportS3MV } from '../services/mv-call-and-rcpa-status-report-s3.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-call-and-rcpa-status-report-mv';
const cronTime = process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME || '0 0 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'call_and_rcpa_report',
  cronTime,
  enabledEnvKey: 'CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED',
  run: async () => {
    const data = await createCallAndRcpaStatusReportS3MV();
    if (!data?.success) {
      throw new Error(data?.message || 'Call and RCPA Status Report MV refresh failed');
    }
    return data;
  },
  buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
  afterRun: () => seedAdminRequestCacheForReports(['call_and_rcpa_report']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["call_and_rcpa_report"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["call_and_rcpa_report"]',
});
