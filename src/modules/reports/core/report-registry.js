/**
 * Report Registry
 *
 * Central registry for all report handlers.
 * Each report type registers its data fetcher and Excel exporter functions.
 *
 * This makes it easy to add new reports - just register them here!
 */

/**
 * Report handler interface:
 * {
 *   fetchData: (email, filters, role, hierarchy) => Promise<data>,
 *   exportToExcel: (data, ...args) => Promise<{filePath, fileName}>,
 *   isEmptyCheck: (data) => boolean, // Optional: custom empty check
 *   getRecordCount: (email, filters, role, hierarchy) => Promise<number>, // Optional: record count
 * }
 */

const reportHandlers = new Map();

/**
 * Register a report handler
 *
 * @param {string} reportKey - Report key identifier (e.g., 'astra_report', 'sample_and_promo')
 * @param {Object} handler - Report handler object
 * @param {Function} handler.fetchData - Function to fetch report data
 * @param {Function} handler.exportToExcel - Function to export data to Excel
 * @param {Function} [handler.isEmptyCheck] - Optional custom empty check function
 */
export const registerReportHandler = (reportKey, handler) => {
  if (!reportKey || typeof reportKey !== 'string') {
    throw new Error('Report key must be a non-empty string');
  }

  if (!handler || typeof handler.fetchData !== 'function') {
    throw new Error(`Report handler for '${reportKey}' must have a fetchData function`);
  }

  if (!handler || typeof handler.exportToExcel !== 'function') {
    throw new Error(`Report handler for '${reportKey}' must have an exportToExcel function`);
  }

  reportHandlers.set(reportKey, handler);
  console.log(`✅ Registered report handler: ${reportKey}`);
};

/**
 * Get a report handler by key
 *
 * @param {string} reportKey - Report key identifier
 * @returns {Object|null} Report handler or null if not found
 */
export const getReportHandler = (reportKey) => {
  return reportHandlers.get(reportKey) || null;
};

/**
 * Check if a report handler is registered
 *
 * @param {string} reportKey - Report key identifier
 * @returns {boolean}
 */
export const hasReportHandler = (reportKey) => {
  return reportHandlers.has(reportKey);
};

/**
 * Get all registered report keys
 *
 * @returns {string[]}
 */
export const getRegisteredReportKeys = () => {
  return Array.from(reportHandlers.keys());
};

/**
 * Get total record count from report data (for max-records limit check).
 * @param {string} reportKey - Report key (astra_report, sample_and_promo, etc.)
 * @param {Object|Array} reportData - Fetched report data
 * @returns {number} Total record count
 */
export const getTotalRecordCount = (reportKey, reportData) => {
  console.log('Report data:', reportData);
  if (reportData == null) return 0;
  if (reportKey === 'astra_report') {
    const rsm = reportData.rsmData?.count ?? 0;
    const asm = reportData.ASMData?.count ?? 0;
    const tm = reportData.TMData?.count ?? 0;
    console.log(
      'Total record count:',
      (typeof rsm === 'number' ? rsm : 0) +
        (typeof asm === 'number' ? asm : 0) +
        (typeof tm === 'number' ? tm : 0)
    );
    return (
      (typeof rsm === 'number' ? rsm : 0) +
      (typeof asm === 'number' ? asm : 0) +
      (typeof tm === 'number' ? tm : 0)
    );
  }

  console.log('Total record count:', reportData);
  console.log('Total record count:', reportData.length);
  if (Array.isArray(reportData)) return reportData.length;
  return 0;
};
