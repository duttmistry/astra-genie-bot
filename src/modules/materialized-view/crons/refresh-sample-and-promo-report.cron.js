/**
 * Cron: Refresh Sample and Promo Report materialized view.
 * Uses createSampleAndPromoReportMV, then seeds admin cache for sample_and_promo.
 */

import { createSampleAndPromoReportS3MV } from '../services/mv-sample-and-promo-report-s3.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-sample-and-promo-report-mv';
const cronTime = process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_TIME || '0 0 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'sample_and_promo',
  cronTime,
  enabledEnvKey: 'SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED',
  run: async () => {
    const data = await createSampleAndPromoReportS3MV();
    if (!data?.success) {
      throw new Error(data?.message || 'Sample and Promo Report MV refresh failed');
    }
    return data;
  },
  buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
  afterRun: () => seedAdminRequestCacheForReports(['sample_and_promo']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["sample_and_promo"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["sample_and_promo"]',
});
