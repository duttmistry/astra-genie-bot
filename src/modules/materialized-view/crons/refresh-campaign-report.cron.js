/**
 * Cron: Refresh Campaign Report materialized view.
 * Uses createCampaignReportS3MV (S3), then seeds admin cache for campaign_report.
 */

import { createCampaignReportS3MV } from '../services/mv-campaign-report-s3.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-campaign-report-mv';
const cronTime = process.env.CAMPAIGN_REPORT_MV_CRON_TIME || '0 0 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'campaign_report',
  cronTime,
  enabledEnvKey: 'CAMPAIGN_REPORT_MV_CRON_ENABLED',
  run: async () => {
    const data = await createCampaignReportS3MV();
    if (!data?.success) {
      throw new Error(data?.message || 'Campaign Report MV refresh failed');
    }
    return data;
  },
  buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
  afterRun: () => seedAdminRequestCacheForReports(['campaign_report']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["campaign_report"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["campaign_report"]',
});
