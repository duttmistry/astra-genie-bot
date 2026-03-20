import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/**
 * Fetch Call and RCPA Status Report rows from the materialized view.
 * This is a pure data helper used by the worker (no queueing logic).
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role (not used for filtering, admin gets all)
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Report data rows
 */
export const fetchCallAndRcpaStatusRows = async (email, filters = {}, role, hierarchy) => {
  return fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_call_and_rcpa_status_report',
    positionColumn: 'emp_position_cd',
    reportName: 'Call and RCPA Status Report',
    filterColumns: {
      tm: 'emp_position_cd',
      sm: 'sm_alignment_id',
      asm: 'asm_alignment_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'emp_division',
    clusterColumn: 'vertical',
  });
};

/**
 * Queue-based Call and RCPA Status report execution using export_jobs + workers.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getCallAndRcpaStatusReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'call_and_rcpa_report',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
