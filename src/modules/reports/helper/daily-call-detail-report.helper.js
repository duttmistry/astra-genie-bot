import { executeReportWithQueue } from '../core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../../../config/export.config.js';
import { fetchMvReportRows } from './fetchMvReportRows.helper.js';

/** Key columns for merging: same combination => merge other columns with "," when values differ */
const DAILY_CALL_MERGE_KEY_FIELDS = [
  'time_key',
  'emp_position_code',
  'drl_customer_oce_id',
  'cegedim_event_id',
];

/**
 * Get value from a row supporting both lowercase and UPPERCASE keys (MV/DB may return either).
 * @param {Object} row
 * @param {string} field - lowercase field name
 * @returns {*}
 */
const getRowVal = (row, field) => row[field] ?? row[field?.toUpperCase?.()] ?? null;

/**
 * Build a unique key string for grouping from the merge key fields.
 * @param {Object} row
 * @returns {string}
 */
const getMergeKey = (row) =>
  DAILY_CALL_MERGE_KEY_FIELDS.map((f) => String(getRowVal(row, f) ?? '')).join('\0');

/**
 * Merge Daily Call Detail rows that share the same time_key, emp_position_code, drl_customer_oce_id, cegedim_event_id.
 * For key columns the first row's value is kept. For other columns: if all values in the group are the same, that value is used;
 * if they differ, unique values are joined with ",".
 *
 * @param {Array<Object>} rows - Raw MV rows (may have lowercase or UPPERCASE keys)
 * @returns {Array<Object>} Merged rows (lowercase keys)
 */
export const mergeDailyCallDetailRows = (rows = []) => {
  if (!Array.isArray(rows) || rows.length === 0) return rows;

  const keySet = new Set(DAILY_CALL_MERGE_KEY_FIELDS);
  const groups = new Map();

  for (const row of rows) {
    const k = getMergeKey(row);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }

  const merged = [];
  for (const group of groups.values()) {
    const first = group[0];
    /** @type {Object<string, *>} */
    const out = {};

    // Key columns: take from first row (normalize to lowercase key)
    for (const field of DAILY_CALL_MERGE_KEY_FIELDS) {
      out[field] = getRowVal(first, field);
    }

    // Collect all column names from the group (lowercase)
    const allCols = new Set();
    for (const row of group) {
      for (const key of Object.keys(row)) {
        const lower = typeof key === 'string' ? key.toLowerCase() : key;
        allCols.add(lower);
      }
    }

    // Other columns: merge — same value keep, different values join with ","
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
        out[col] = [...unique].sort((a, b) => String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })).join(',');
      }
    }

    merged.push(out);
  }

  return merged;
};

/**
 * Fetch Daily Call Detail Report rows from the base table.
 * This is a pure data helper used by the worker (no queueing logic).
 *
 * @param {string} email - User email for hierarchy-based filtering
 * @param {Object} filters - Query filters
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy
 * @returns {Promise<Array>} Report data rows
 */
export const fetchDailyCallDetailRows = async (email, filters = {}, role, hierarchy) => {
  return fetchMvReportRows(email, filters, role, hierarchy, {
    tableName: 'mv_daily_call_detail_report',
    positionColumn: 'emp_position_code',
    reportName: 'Daily Call Detail Report',
    filterColumns: {
      tm: 'emp_position_code',
      sm: 'sm_alignment_id',
      rsm: 'rsm_alignment_id',
      asm: 'asm_alignment_id',
      nsm: 'nsm_alignment_id',
      dh: 'dh_alignment_id',
      vh: 'vh_alignment_id',
    },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'emp_division',
    clusterColumn: 'vertical',
  });
};

/**
 * Queue-based Daily Call Detail report execution using export_jobs + workers.
 *
 * @param {string} email
 * @param {Object} filters
 * @param {Object} [context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} FAST/SLOW response with job info / file details
 */
export const getDailyCallDetailReport = async (email, filters = {}, context = {}) => {
  return executeReportWithQueue({
    email,
    filters,
    reportKey: 'daily_call_report',
    routeVersion: DEFAULT_ROUTE_VERSION,
    ...context,
  });
};
