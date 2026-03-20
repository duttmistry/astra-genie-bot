import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/**
 * Fetch Sample and Promo Report rows from the base table and shape them for grid / export.
 * This is a pure data helper (no queueing/worker logic).
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Shaped report rows
 */
export const fetchSampleAndPromoRows = async (email, filters = {}, role, hierarchy) => {
  const rows = await fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_sample_and_promo_report',
    positionColumn: 'tm_position_id',
    reportName: 'Sample and Promo Report',
    filterColumns: {
      tm: 'tm_position_id',
      sm: 'sm_position_id',
      rsm: 'rsm_position_id',
      asm: 'asm_position_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'division_name',
    clusterColumn: 'vertical',
  });

  // Shape data to match the Sample & Promo hierarchy grid columns (for Excel)
  const results = rows.map((row) => ({
    // Time / period
    time_key: row.time_key ?? null,

    // TM / hierarchy
    tm_position_id: row.tm_position_id ?? null,
    tm_position_name: row.tm_position_code ?? null,
    tm_id: row.tm_id ?? null,
    tm_desc: row.tm_desc ?? null,
    division_code: row.division_code ?? null,
    division_name: row.division_name ?? null,
    tm_hq_id: row.tm_hq_id ?? null,
    tm_hq_name: row.tm_hq_name ?? null,
    asm_position_id: row.asm_position_id ?? null,
    asm_position_name: row.asm_position_name ?? null,
    asm_name: row.asm ?? null,
    rsm_position_id: row.rsm_position_id ?? null,
    rsm_position_name: row.rsm_position_name ?? null,
    rsm_name: row.rsm ?? null,
    sm_position_id: row.sm_position_id ?? null,
    sm_position_name: row.sm_position_name ?? null,
    sm_name: row.sm ?? null,

    // Customer
    customer_oce_id: row.customer_oce_id ?? null,
    customer_id: row.customer_id ?? null,
    customer_desc: row.customer_desc ?? null,
    customer_type: row.customer_type ?? null,
    customer_classification: row.customer_classification ?? null,
    customer_speciality: row.customer_speciality ?? null,
    customer_segment: row.customer_segment ?? null,
    customer_tagging: row.customer_tagging ?? null,
    customer_category: row.customer_category ?? null,

    // Product (product_type is derived in the MV)
    product_type: row.product_type ?? null,
    product_name: row.product_name ?? null,

    // Metric
    quantity: row.quantity ?? row.sample_quantity ?? 0,
    vertical: row.vertical ?? null,
  }));

  return results;
};

/**
 * Queue-based Sample and Promo report execution using export_jobs + workers
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getSampleAndPromoReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'sample_and_promo',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
