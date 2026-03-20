/**
 * Shared helper to fetch rows from a materialized view using hierarchy + month filters.
 * Used by Call and RCPA Status, Daily Call Detail, and Sample and Promo report workers.
 *
 * @param {string} email - User email (for logging)
 * @param {Object} filters - Query filters (may contain month/MONTH)
 * @param {string} role - User role (ADMIN bypasses position filter)
 * @param {Object} hierarchy - User hierarchy (tmPositionCodes)
 * @param {Object} options - { tableName, positionColumn, reportName }
 * @returns {Promise<Array>} Raw rows from the MV
 */

import db from '../../../models/index.js';
import logger from '../../../utils/logger.js';
import { env } from '../../../config/env.js';
import {
  BUILD_TIME_KEY_MONTH_FILTER,
  isMonthFilterActive,
} from '../../../utils/astra-report.util.js';

const normalizeFilterValues = (values) => {
  if (!Array.isArray(values)) return [];
  return values
    .filter((value) => value !== undefined && value !== null)
    .map((value) => String(value).trim())
    .filter((value) => value !== '');
};

const intersectFilterValues = (baseValues, filterValues) => {
  const baseSet = new Set(normalizeFilterValues(baseValues));
  const normalizedFilter = normalizeFilterValues(filterValues);
  if (baseSet.size === 0) return [];
  return normalizedFilter.filter((value) => baseSet.has(value));
};

const buildMvWhereClause = (
  filters,
  role,
  hierarchy,
  positionColumn,
  reportName,
  {
    filterColumns = {},
    divisionCodeColumn = 'division_code',
    divisionNameColumn = 'emp_division',
    clusterColumn = 'vertical',
  } = {}
) => {
  const monthFilterValue = filters?.month || filters?.MONTH;
  const monthClause = isMonthFilterActive(monthFilterValue)
    ? BUILD_TIME_KEY_MONTH_FILTER(monthFilterValue)
    : {};
  const tmPositionCodes = Array.isArray(hierarchy?.tmPositionCodes)
    ? hierarchy.tmPositionCodes
    : [];

  const whereParts = [];
  const replacements = {};

  const filterColumnMap = {
    tm: positionColumn,
    sm: 'sm_alignment_id',
    rsm: 'rsm_alignment_id',
    asm: 'asm_alignment_id',
    nsm: 'nsm_alignment_id',
    dh: 'dh_alignment_id',
    vh: 'vh_alignment_id',
    ...filterColumns,
  };

  const tmFilterValues = normalizeFilterValues(filters?.tm);

  if (role !== 'ADMIN') {
    if (!tmPositionCodes.length) {
      logger.info(`${reportName}: No tmPositionCodes in hierarchy, returning 0 rows`);
      return { empty: true, whereSQL: '', replacements: {} };
    }

    let effectiveTmValues = normalizeFilterValues(tmPositionCodes);
    if (tmFilterValues.length > 0) {
      effectiveTmValues = intersectFilterValues(tmPositionCodes, tmFilterValues);
      if (effectiveTmValues.length === 0) {
        logger.info(`${reportName}: No matching TM filters after intersection, returning 0 rows`);
        return { empty: true, whereSQL: '', replacements: {} };
      }
    }

    whereParts.push(`${positionColumn} IN (:tmPositionCodes)`);
    replacements.tmPositionCodes = effectiveTmValues;
  } else if (tmFilterValues.length > 0) {
    whereParts.push(`${positionColumn} IN (:tmFilterValues)`);
    replacements.tmFilterValues = tmFilterValues;
  }

  const filterKeys = ['sm', 'rsm', 'asm', 'nsm', 'dh', 'vh'];
  filterKeys.forEach((key) => {
    const columnName = filterColumnMap[key];
    const values = normalizeFilterValues(filters?.[key]);
    if (!columnName || values.length === 0) return;
    whereParts.push(`${columnName} IN (:${key}FilterValues)`);
    replacements[`${key}FilterValues`] = values;
  });

  const divisionValues = normalizeFilterValues(filters?.division);
  if (divisionValues.length > 0) {
    const normalizedValues = divisionValues.map((value) => value.toLowerCase());
    whereParts.push(
      `(LOWER(CAST(${divisionCodeColumn} AS TEXT)) IN (:division_vals_1) OR LOWER(CAST(${divisionNameColumn} AS TEXT)) IN (:division_vals_2))`
    );
    replacements.division_vals_1 = normalizedValues;
    replacements.division_vals_2 = normalizedValues;
  }

  const clusterValues = normalizeFilterValues(filters?.cluster);
  if (clusterColumn && clusterValues.length > 0) {
    const normalizedClusters = clusterValues.map((value) => value.toLowerCase());
    whereParts.push(`LOWER(CAST(${clusterColumn} AS TEXT)) IN (:cluster_vals)`);
    replacements.cluster_vals = normalizedClusters;
  }

  const timeKeyFilter = monthClause.time_key;
  if (timeKeyFilter && typeof timeKeyFilter === 'object') {
    const symbols = Object.getOwnPropertySymbols(timeKeyFilter);
    if (symbols.length > 0) {
      const betweenVals = timeKeyFilter[symbols[0]];
      if (Array.isArray(betweenVals) && betweenVals.length === 2) {
        whereParts.push('time_key BETWEEN :time_key_start AND :time_key_end');
        replacements.time_key_start = betweenVals[0];
        replacements.time_key_end = betweenVals[1];
      }
    }
  }

  const whereSQL = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
  return { empty: false, whereSQL, replacements };
};

export const fetchMvReportRows = async (
  email,
  filters = {},
  role,
  hierarchy,
  {
    tableName,
    positionColumn,
    reportName,
    filterColumns,
    divisionCodeColumn,
    divisionNameColumn,
    clusterColumn,
  }
) => {
  try {
    logger.info(`Fetching ${reportName} data`, {
      email,
      filters,
      role,
      hierarchy,
      requestTime: Date.now(),
    });

    const DB_SCHEMA = env.DB_SCHEMA || 'gg_india_sfe';
    const { empty, whereSQL, replacements } = buildMvWhereClause(
      filters,
      role,
      hierarchy,
      positionColumn,
      reportName,
      { filterColumns, divisionCodeColumn, divisionNameColumn, clusterColumn }
    );
    if (empty) return [];

    const results = await db.sequelize.query(
      `SELECT * FROM ${DB_SCHEMA}.${tableName} ${whereSQL}`,
      {
        type: db.Sequelize.QueryTypes.SELECT,
        logging: false,
        replacements,
      }
    );

    logger.info(`${reportName}: Retrieved ${results.length} records`);
    return results;
  } catch (error) {
    logger.error(`Error fetching ${reportName}`, {
      error: error.message,
      stack: error.stack,
    });
    throw new Error(`Failed to fetch ${reportName}: ${error.message}`);
  }
};

export const fetchMvReportRowCount = async (
  email,
  filters = {},
  role,
  hierarchy,
  {
    tableName,
    positionColumn,
    reportName,
    filterColumns,
    divisionCodeColumn,
    divisionNameColumn,
    clusterColumn,
  }
) => {
  try {
    logger.info(`Fetching ${reportName} record count`, {
      email,
      filters,
      role,
      hierarchy,
      requestTime: Date.now(),
    });

    const DB_SCHEMA = env.DB_SCHEMA || 'gg_india_sfe';
    const { empty, whereSQL, replacements } = buildMvWhereClause(
      filters,
      role,
      hierarchy,
      positionColumn,
      reportName,
      { filterColumns, divisionCodeColumn, divisionNameColumn, clusterColumn }
    );
    if (empty) return 0;

    const countQuery = `SELECT COUNT(*)::int AS count FROM ${DB_SCHEMA}.${tableName} ${whereSQL}`;
    const countResult = await db.sequelize.query(countQuery, {
      type: db.Sequelize.QueryTypes.SELECT,
      logging: false,
      replacements,
    });
    const [{ count }] = countResult;
    logger.info(`${reportName}: Record count is ${count ?? 0}`);
    return count ?? 0;
  } catch (error) {
    logger.error(`Error fetching ${reportName} record count`, {
      error: error.message,
      stack: error.stack,
    });
    throw new Error(`Failed to fetch ${reportName} record count: ${error.message}`);
  }
};
