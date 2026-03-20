/**
 * Cron: Refresh Chemist Masters materialized view.
 * Uses createChemistMastersMV, then seeds admin cache for chemist_masters.
 */

import { createChemistMastersMV } from '../services/mv-chemist-masters.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createMvRefreshCron } from './mv-refresh-cron.factory.js';

const jobName = 'refresh-chemist-masters-report-mv';
const cronTime = process.env.CHEMIST_MASTERS_MV_CRON_TIME || '0 0 * * *';

createMvRefreshCron({
  jobName,
  reportKey: 'chemist_masters',
  cronTime,
  enabledEnvKey: 'CHEMIST_MASTERS_MV_CRON_ENABLED',
  run: async () => {
    const data = await createChemistMastersMV();
    if (!data?.success) {
      throw new Error(data?.message || 'Chemist Masters MV refresh failed');
    }
    return data;
  },
  buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
  afterRun: () => seedAdminRequestCacheForReports(['chemist_masters']),
  afterRunSuccessLabel: 'Admin cache seed completed for ["chemist_masters"]',
  afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["chemist_masters"]',
});
