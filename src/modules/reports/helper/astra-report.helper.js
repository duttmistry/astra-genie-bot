/**
 * Astra Report Helper
 * 
 * Uses the base report handler for common functionality.
 * Report-specific logic is minimal - just passes the report key.
 */

import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';

/**
 * Get Astra Report data using export job system
 *
 * @param {string} email - User email
 * @param {Object} filters - Query filters (may contain month)
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} Report data with job status or completed file/URL
 */
export const getAstraReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'astra_report',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
