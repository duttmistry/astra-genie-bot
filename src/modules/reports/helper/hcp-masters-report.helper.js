import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/**
 * Fetch HCP Masters rows from the materialized view.
 * Directly returns raw rows without any pivoting/aggregation.
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Report data rows
 */
export const fetchHcpMastersRows = async (email, filters = {}, role, hierarchy) => {
  return fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_hcp_masters',
    positionColumn: 'emp_position_cd',
    reportName: 'HCP Masters',
    filterColumns: {
      tm: 'emp_position_cd',
      sm: 'sm_alignment_id',
      rsm: 'rsm_alignment_id',
      asm: 'asm_alignment_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'emp_division',
    clusterColumn: 'vertical',
  });
};

/**
 * Queue-based HCP Masters report execution using export_jobs + workers.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getHcpMastersReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'hcp_masters',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};

