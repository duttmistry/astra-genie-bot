/**
 * Materialized View Service for Other Reports
 * Re-exports services from individual report service files for backward compatibility
 */

// Re-export from individual service files
export { createAstraReportMV } from './mv-astra-report-simple.service.js';
export { createSampleAndPromoReportMV } from './mv-sample-and-promo-report.service.js';
export { createDailyCallDetailReportMV } from './mv-daily-call-detail-report.service.js';
export { createCallAndRcpaStatusReportMV } from './mv-call-and-rcpa-status-report.service.js';

// Re-export common utility
export { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
