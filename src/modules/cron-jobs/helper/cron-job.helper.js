/**
 * Report Archive Configuration
 * Maps report types to their corresponding models and archive settings
 */
import db from '../../../models/index.js';

/**
 * Report archive configuration
 * Each report type has:
 * - sourceModel: The main table model
 * - historyModel: The history table model
 * - timeKeyField: The field name for time-based filtering (usually 'time_key' or 'TIME_KEY')
 * - uniqueKeyFields: Array of fields that uniquely identify a record for duplicate checking
 * - batchSize: Default batch size for archiving (can be overridden by env var)
 * - cronSchedule: Default cron schedule (can be overridden by env var)
 */
export const REPORT_ARCHIVE_CONFIG = {
  astra_report: {
    sourceModel: db.AstraReport,
    historyModel: db.AstraReportHistory,
    timeKeyField: 'time_key',
    uniqueKeyFields: [
      'time_key',
      'psr_position_id',
      'psr_emp_id',
      'tech_kpi_name',
      'kpi_value',
      'role',
    ],
    batchSize: parseInt(process.env.ASTRA_REPORT_ARCHIVE_BATCH_SIZE || '50000', 10),
    cronSchedule: process.env.ASTRA_REPORT_ARCHIVE_CRON || '30 1 1 * *',
    displayName: 'Astra Report',
  },
  'sample-and-promo-report': {
    sourceModel: db.SampleAndPromoReport,
    historyModel: db.SampleAndPromoReportHistory,
    timeKeyField: 'TIME_KEY',
    uniqueKeyFields: ['TIME_KEY', 'EMPLOYEE_CD', 'PRODUCT_CD', 'CALL_DATE'],
    batchSize: parseInt(process.env.SAMPLE_PROMO_REPORT_ARCHIVE_BATCH_SIZE || '50000', 10),
    cronSchedule: process.env.SAMPLE_PROMO_REPORT_ARCHIVE_CRON || '30 1 1 * *',
    displayName: 'Sample and Promo Report',
  },
  'daily-call-detail': {
    sourceModel: db.DailyCallDetailReport,
    historyModel: db.DailyCallDetailReportHistory,
    timeKeyField: 'TIME_KEY',
    uniqueKeyFields: ['TIME_KEY', 'EMPLOYEE_CD', 'CALL_DATE', 'CUSTOMER_CD'],
    batchSize: parseInt(process.env.DAILY_CALL_DETAIL_ARCHIVE_BATCH_SIZE || '50000', 10),
    cronSchedule: process.env.DAILY_CALL_DETAIL_ARCHIVE_CRON || '30 1 1 * *',
    displayName: 'Daily Call Detail Report',
  },
  'call-and-rcpa-status-report': {
    sourceModel: db.CallAndRcpaStatusReport,
    historyModel: db.CallAndRcpaStatusReportHistory,
    timeKeyField: 'TIME_KEY',
    uniqueKeyFields: ['TIME_KEY', 'EMPLOYEE_CD', 'CALL_DATE', 'CUSTOMER_CD'],
    batchSize: parseInt(process.env.CALL_RCPA_STATUS_ARCHIVE_BATCH_SIZE || '50000', 10),
    cronSchedule: process.env.CALL_RCPA_STATUS_ARCHIVE_CRON || '30 1 1 * *',
    displayName: 'Call and RCPA Status Report',
  },
};

/**
 * Get report configuration by report type/key
 * @param {string} reportType - Report type identifier
 * @returns {Object|null} Report configuration or null if not found
 */
export const getReportConfig = (reportType) => {
  return REPORT_ARCHIVE_CONFIG[reportType] || null;
};

/**
 * Get all supported report types
 * @returns {string[]} Array of report type keys
 */
export const getSupportedReportTypes = () => {
  return Object.keys(REPORT_ARCHIVE_CONFIG);
};

/**
 * Validate if a report type is supported
 * @param {string} reportType - Report type to validate
 * @returns {boolean} True if supported, false otherwise
 */
export const isReportTypeSupported = (reportType) => {
  return reportType in REPORT_ARCHIVE_CONFIG;
};
