import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/**
 * Fetch Chemist Masters rows from the materialized view and shape them for grid / export.
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Shaped report rows
 */
export const fetchChemistMastersRows = async (email, filters = {}, role, hierarchy) => {
  const rows = await fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_chemist_masters',
    positionColumn: 'emp_position_code',
    reportName: 'Chemist Masters',
    filterColumns: {
      tm: 'emp_position_code',
      rsm: 'rsm_alignment_id',
      asm: 'asm_alignment_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'emp_division',
    clusterColumn: 'vertical',
  });

  return rows.map((row) => ({
    emp_division: row.emp_division ?? null,
    employee_cd: row.employee_cd ?? null,
    employee_name: row.employee_name ?? null,
    emp_position_code: row.emp_position_code ?? null,
    emp_position: row.emp_position ?? null,
    emp_hq_id: row.emp_hq_id ?? null,
    emp_hq_name: row.emp_hq_name ?? null,
    address: row.address ?? null,
    asm_emp_name: row.asm_emp_name ?? null,
    asm_alignment_id: row.asm_alignment_id ?? null,
    asm_alignment_name: row.asm_alignment_name ?? null,
    rsm_emp_name: row.rsm_emp_name ?? null,
    rsm_alignment_id: row.rsm_alignment_id ?? null,
    rsm_alignment_name: row.rsm_alignment_name ?? null,
    chemist_id: row.chemist_id ?? null,
    chemist_name: row.chemist_name ?? null,
    email: row.email ?? null,
    phone_number: row.phone_number ?? null,
    city: row.city ?? null,
    state: row.state ?? null,
    postal_code: row.postal_code ?? null,
    time_key: row.time_key ?? null,
  }));
};

/**
 * Queue-based Chemist Masters report execution using export_jobs + workers
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getChemistMastersReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'chemist_masters',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
