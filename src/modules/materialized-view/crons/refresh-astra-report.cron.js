/**
 * Cron: Refresh Astra Report materialized views (PSR, ASM, RSM).
 * Uses refreshMaterializedViewsFromS3Service (S3), then seeds admin cache for astra_report.
 */

import { refreshMaterializedViewsFromS3Service } from '../services/mv-astra-report-s3.service.js';
import { resolveMVName } from '../../../utils/astra-report.util.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-astra-report-mv';
const cronTime = process.env.ASTRA_REPORT_MV_CRON_TIME || '00 00 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'astra_report',
  cronTime,
  enabledEnvKey: 'ASTRA_REPORT_MV_CRON_ENABLED',
  run: async () => refreshMaterializedViewsFromS3Service({ calledFromCron: true }),
  buildDetails: (data) =>
    data?.roles
      ? Object.entries(data.roles)
          .map(([role, d]) => `Role ${role}: MV ${resolveMVName(role)} created with ${d?.recordCount ?? 0} records`)
          .join('; ')
      : 'Astra Report refreshed',
  afterRun: () => seedAdminRequestCacheForReports(['astra_report']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["astra_report"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["astra_report"]',
});
