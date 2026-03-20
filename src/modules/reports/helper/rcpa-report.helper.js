import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/**
 * Fetch RCPA Report rows from the materialized view.
 *
 * Note: mv_rcpa_report_s3 does not currently expose time_key, so month filtering
 * is skipped here until that column is added to the source/MV schema.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {string} role
 * @param {Object} hierarchy
 * @returns {Promise<Array>}
 */
export const fetchRcpaRows = async (email, filters = {}, role, hierarchy) => {
  return fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_rcpa_report_s3',
    positionColumn: 'tm_position',
    reportName: 'RCPA Report',
    filterColumns: {
      tm: 'tm_position',
      sm: 'sm_position_id',
      rsm: 'rsm_position_id',
      asm: 'asm_position_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'division',
    clusterColumn: 'vertical',
  });
};

/**
 * Queue-based RCPA report execution using export_jobs + workers.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context]
 * @returns {Promise<Object>}
 */
export const getRcpaReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'rcpa',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
