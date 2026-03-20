import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/** Key columns for merging: rows sharing the same combination are merged */
const CAMPAIGN_DETAIL_MERGE_KEY_FIELDS = ['tm_position_id', 'customer_oce_id', 'time_key'];

const getRowVal = (row, field) => row[field] ?? row[field?.toUpperCase?.()] ?? null;

const getMergeKey = (row) =>
  CAMPAIGN_DETAIL_MERGE_KEY_FIELDS.map((f) => String(getRowVal(row, f) ?? '')).join('\0');

/**
 * Merge Campaign Detail rows that share the same tm_position_id + customer_oce_id + time_key.
 * For key columns the first row's value is kept. For other columns: if all values in the
 * group are the same, that value is used; if they differ, unique values are joined with ",".
 *
 * @param {Array<Object>} rows
 * @returns {Array<Object>} Merged rows (lowercase keys)
 */
export const mergeCampaignDetailRows = (rows = []) => {
  if (!Array.isArray(rows) || rows.length === 0) return rows;

  const keySet = new Set(CAMPAIGN_DETAIL_MERGE_KEY_FIELDS);
  const groups = new Map();

  for (const row of rows) {
    const k = getMergeKey(row);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }

  const merged = [];
  for (const group of groups.values()) {
    const first = group[0];
    const out = {};

    for (const field of CAMPAIGN_DETAIL_MERGE_KEY_FIELDS) {
      out[field] = getRowVal(first, field);
    }

    const allCols = new Set();
    for (const row of group) {
      for (const key of Object.keys(row)) {
        allCols.add(typeof key === 'string' ? key.toLowerCase() : key);
      }
    }

    for (const col of allCols) {
      if (keySet.has(col)) continue;

      const values = group
        .map((r) => getRowVal(r, col))
        .filter((v) => v != null && String(v).trim() !== '')
        .map((v) => String(v).trim());
      const unique = [...new Set(values)];

      if (unique.length === 0) {
        out[col] = getRowVal(first, col);
      } else if (unique.length === 1) {
        out[col] = unique[0];
      } else {
        out[col] = [...unique]
          .sort((a, b) => String(a).localeCompare(String(b), undefined, { sensitivity: 'base' }))
          .join(',');
      }
    }

    merged.push(out);
  }

  return merged;
};

/**
 * Fetch Campaign Detail Report rows from the materialized view.
 * This is a pure data helper used by the worker (no queueing logic).
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role (ADMIN gets all records)
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Report data rows
 */
export const fetchCampaignDetailRows = async (email, filters = {}, role, hierarchy) => {
  return fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_campaign_report',
    positionColumn: 'tm_position_id',
    reportName: 'Campaign Detail Report',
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
};

/**
 * Queue-based Campaign Detail report execution using export_jobs + workers.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getCampaignDetailReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'campaign_detail',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
