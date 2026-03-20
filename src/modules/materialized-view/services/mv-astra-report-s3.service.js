/**
 * Materialized View Service for Astra Report S3 Table
 * Creates materialized views with dynamic KPI columns from astra_report_s3
 */

import { sequelize } from '../../../config/database.js';
import { ASTRA_REPORT_ROLES, resolveMVName } from '../../../utils/astra-report.util.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';
import {
  getExcludedDivisionCodes,
  ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY,
  DEFAULT_EXCLUDED_DIVISION_CODES,
} from '../utils/astra-report-excluded-divisions.util.js';

export {
  getExcludedDivisionCodes,
  ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY,
  DEFAULT_EXCLUDED_DIVISION_CODES,
};

//#region [EXCLUDED DIVISION CODES]

/**
 * Build SQL fragment for division_code exclusion: AND <column> NOT IN ('a','b','c').
 * Escapes single quotes in each code. If codes is empty, returns AND 1=1 so query stays valid.
 * @param {string[]} codes
 * @param {string} [qualifiedColumn='division_code'] - e.g. 'division_code' or 'ar.division_code'
 * @returns {string}
 */
export const buildDivisionExclusionSql = (codes = [], qualifiedColumn = 'division_code') => {
  if (!codes || codes.length === 0) {
    return ' AND 1=1';
  }
  const escaped = codes.map((c) => `'${String(c).replace(/'/g, "''")}'`);
  return ` AND ${qualifiedColumn} NOT IN (${escaped.join(',')})`;
};

//#endregion [EXCLUDED DIVISION CODES]

//#region [KPI HEADER MAP BUILDER]

/**
 * Build a map from KPI header (sfe_business_kpi) to key and group information
 */
const buildKpiHeaderMap = (kpiColumns) => {
  try {
    const headerMap = {};

    kpiColumns?.forEach((group) => {
      headerMap[group.tech_kpi_name] = {
        key: group?.sfe_business_kpi,
      };
    });

    return headerMap;
  } catch (error) {
    console.error('❌ Error building KPI header map:', error);
    throw new Error('Failed to build KPI header map');
  }
};

//#endregion [KPI HEADER MAP BUILDER]

//#region [DYNAMIC KPI SELECT BUILDER]

/**
 * Build dynamic KPI SELECT clause
 */
const buildDynamicKpiSelect = (kpiKeys = [], kpiColumns) => {
  try {
    const kpiHeaderMap = buildKpiHeaderMap(kpiColumns);

    return kpiKeys
      .map((kpiKey) => {
        const headerEntry = kpiHeaderMap?.[kpiKey]?.key;

        if (!headerEntry) {
          console.warn(`⚠️ No header found for KPI key: ${kpiKey}`);
          return null;
        }

        const escapedHeader = headerEntry.replace(/'/g, "''");

        return `
        MAX(
          CASE
          WHEN ar.sfe_business_kpi = '${escapedHeader}'
          THEN ar.kpi_value
          END
          ) AS "${kpiKey}"
          `;
      })
      .filter(Boolean)
      .join(',\n');
  } catch (error) {
    console.error('❌ Error building dynamic KPI select clause:', error);
    throw new Error('Failed to build dynamic KPI SELECT clause');
  }
};

//#endregion [DYNAMIC KPI SELECT BUILDER]

//#region [KPI COLUMNS MATERIALIZED VIEW FROM S3]

/**
 * Create materialized view for KPI columns from astra_report_s3 table
 */
export const createKpiColumnsMaterializedViewFromS3 = async () => {
  try {
    const excludedCodes = await getExcludedDivisionCodes();
    const divisionClause = buildDivisionExclusionSql(excludedCodes, 'ar.division_code');

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS gg_india_sfe.mv_astra_report_kpis CASCADE;

      CREATE MATERIALIZED VIEW gg_india_sfe.mv_astra_report_kpis AS
      SELECT
        ar.role,
        ar.sfe_business_kpi,
        ar.tech_kpi_name,
        ar.kpi_order,
        ar.kpi_category,
        ar.kpi_category_order,
        ar.kpi_format
      FROM gg_india_sfe.astra_report_s3 ar
      WHERE ar.sfe_business_kpi IS NOT NULL
        AND ar.tech_kpi_name IS NOT NULL
        ${divisionClause}
      GROUP BY
        ar.role,
        ar.sfe_business_kpi,
        ar.tech_kpi_name,
        ar.kpi_order,
        ar.kpi_category,
        ar.kpi_category_order,
        ar.kpi_format;
    `;

    await sequelize.query(sql);

    const [[{ count }]] = await sequelize.query(
      `SELECT COUNT(*)::int AS count FROM gg_india_sfe.mv_astra_report_kpis`
    );

    console.log(`✅ KPI columns S3 materialized view created successfully, records: ${count}`);
    logger.info(`KPI columns S3 materialized view created successfully, records: ${count}`);

    return {
      success: true,
      message: 'KPI columns S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create KPI columns S3 materialized view', error);
    throw new Error(`Failed to create KPI columns S3 materialized view: ${error.message}`);
  }
};

//#endregion [KPI COLUMNS MATERIALIZED VIEW FROM S3]

//#region [KPI COLUMNS FETCHER]

/**
 * Fetch KPI columns from S3 table for a specific role
 */
export const getKpiColumnsFromAstraReportS3 = async (role) => {
  try {
    const excludedCodes = await getExcludedDivisionCodes();
    const divisionClause = buildDivisionExclusionSql(excludedCodes);

    const kpiColumns = await sequelize.query(
      `
      SELECT
        sfe_business_kpi,
        kpi_value,
        tech_kpi_name,
        kpi_order,
        kpi_category_order,
        kpi_category,
        role,
        kpi_format
      FROM gg_india_sfe.astra_report_s3
      WHERE role = :role${divisionClause}
      ORDER BY kpi_category_order ASC, kpi_order ASC
    `,
      {
        replacements: { role },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    return kpiColumns;
  } catch (error) {
    console.error(`❌ Error fetching KPI columns for role: ${role}`, error);
    throw new Error(`Failed to fetch KPI columns for role: ${role}`);
  }
};

//#endregion [KPI COLUMNS FETCHER]

//#region [MATERIALIZED VIEW CREATION]

/**
 * Create materialized view with static + dynamic KPI columns from S3 table
 */
export const createAstraReportS3MVQuery = async (role, kpiColumns) => {
  if (!role) {
    return {
      success: false,
      message: 'Role is required to create Astra Report materialized view',
      recordCount: 0,
    };
  }

  const mvName = resolveMVName(role);

  try {
    //#region STATIC COLUMNS

    const STATIC_COLUMNS = `
      ar.time_key,

      ar.psr_position_id   AS tm_position_id,
      ar.psr_position_name AS tm_position_name,
      ar.psr_emp_id        AS tm_id,
      ar.psr_name          AS tm_name,

      ar.vertical,
      ar.division_code,
      ar.division_name,

      ar.psr_hq_id         AS tm_hq_id,
      ar.psr_hq_name       AS tm_hq_name,

      ar.asm_position_id,
      ar.asm_position_name,
      ar.asm_emp_id        AS asm_id,
      ar.asm_name,

      ar.rsm_position_id,
      ar.rsm_position_name,
      ar.rsm_emp_id        AS rsm_id,
      ar.rsm_name,
      ar.rsm_category,

      ar.sm_position_id,
      ar.sm_position_name,
      ar.sm_emp_id         AS sm_id,
      ar.sm_name,

      ar.nsm_position_id,
      ar.nsm_position_name,
      ar.nsm_emp_id        AS nsm_id,
      ar.nsm_name,

      ar.dh_position_id,
      ar.dh_position_name,
      ar.dh_emp_id         AS dh_id,
      ar.dh_name,

      ar.vh_position_id,
      ar.vh_position_name,
      ar.vh_emp_id         AS vh_id,
      ar.vh_name,

      ar.state,
      '${role}'::text      AS role
    `;

    //#endregion STATIC COLUMNS

    //#region DYNAMIC KPI COLUMNS

    if (!kpiColumns || kpiColumns.length === 0) {
      return {
        success: false,
        message: `No KPI columns found for role: ${role}`,
        recordCount: 0,
      };
    }

    // Get unique KPI keys, filtering out null/undefined values and trimming whitespace
    const dynamicKpis = Array.from(new Set(kpiColumns?.map((col) => col.tech_kpi_name)));

    const dynamicKpiSQL = buildDynamicKpiSelect(dynamicKpis, kpiColumns);

    //#endregion DYNAMIC KPI COLUMNS

    //#region MATERIALIZED VIEW SQL
    const excludedCodes = await getExcludedDivisionCodes();
    const divisionClause = buildDivisionExclusionSql(excludedCodes, 'ar.division_code');

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        ${STATIC_COLUMNS},
        ${dynamicKpiSQL}
      FROM gg_india_sfe.astra_report_s3 ar
      WHERE ar.role = '${role}'${divisionClause}
      GROUP BY
        ar.time_key,
        ar.psr_position_id,
        ar.psr_position_name,
        ar.psr_emp_id,
        ar.psr_name,
        ar.vertical,
        ar.division_code,
        ar.division_name,
        ar.psr_hq_id,
        ar.psr_hq_name,
        ar.asm_position_id,
        ar.asm_position_name,
        ar.asm_emp_id,
        ar.asm_name,
        ar.rsm_position_id,
        ar.rsm_position_name,
        ar.rsm_emp_id,
        ar.rsm_name,
        ar.rsm_category,
        ar.sm_position_id,
        ar.sm_position_name,
        ar.sm_emp_id,
        ar.sm_name,
        ar.nsm_position_id,
        ar.nsm_position_name,
        ar.nsm_emp_id,
        ar.nsm_name,
        ar.dh_position_id,
        ar.dh_position_name,
        ar.dh_emp_id,
        ar.dh_name,
        ar.vh_position_id,
        ar.vh_position_name,
        ar.vh_emp_id,
        ar.vh_name,
        ar.state;
    `;

    //#endregion MATERIALIZED VIEW SQL

    await sequelize.query(sql);

    // ---------- RECORD COUNT ----------
    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    console.log(`✅ S3 Materialized view created successfully for role: ${role}, records: ${count}`);

    return {
      success: true,
      message: `S3 Materialized view created successfully for role: ${role}`,
      recordCount: count,
    };
  } catch (error) {
    console.error(`❌ Failed to create S3 materialized view for role: ${role}`, error);

    return {
      success: false,
      message: `S3 Materialized view creation failed for role: ${role}`,
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [MATERIALIZED VIEW CREATION]

//#region [ROLE WISE DATA FETCH + MV CREATION]

/**
 * Fetch Astra Report data from S3 table and create role-wise materialized view
 */
export const getAstraReportS3DataRoleWise = async (role) => {
  if (!role) {
    return {
      success: false,
      message: 'Role is required to fetch Astra report data',
    };
  }

  try {
    // Fetch KPI columns from Astra Report S3 table
    const kpiColumns = await getKpiColumnsFromAstraReportS3(role);

    if (!kpiColumns || kpiColumns.length === 0) {
      return {
        success: false,
        message: `No KPI columns found for role: ${role}`,
        recordCount: 0,
      };
    }

    // Create materialized view with the fetched KPI columns
    const mvResult = await createAstraReportS3MVQuery(role, kpiColumns);

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('astra_report_s3', 'astra_report');

    // Invalidate request cache for astra_report after successful refresh
    await invalidateCacheForReportKey('astra_report');

    if (!mvResult.success) {
      return mvResult; // bubble up exact message
    }
    console.log(
      `✅ Astra report S3 MV created for role: ${role}, records: ${mvResult?.recordCount || 0}`
    );

    console.log('mvResult: ', mvResult);
    return {
      success: true,
      message: `Astra report S3 MV created for role: ${role}`,
      recordCount: mvResult?.recordCount || 0,
    };
  } catch (error) {
    console.error(`❌ Error processing Astra report S3 for role: ${role}`, error);

    return {
      success: false,
      message: `Failed Astra report S3 processing for role: ${role}`,
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [ROLE WISE DATA FETCH + MV CREATION]

//#region [Refresh Materialized View]

/**
 * Refreshes Astra Report materialized views for all roles (PSR, ASM, RSM) from S3 table.
 * @param {Object} [options] - Optional settings
 * @param {boolean} [options.calledFromCron=false] - When true, logs role-wise MV creation/failure
 * @returns {Promise<Object>} { message, roles }
 */
export const refreshMaterializedViewsFromS3Service = async (options = {}) => {
  const { calledFromCron = false } = options;
  const roles = ASTRA_REPORT_ROLES;
  const results = {};

  for (const role of roles) {
    const result = await getAstraReportS3DataRoleWise(role);

    if (!result?.success) {
      const mvName = resolveMVName(role);
      const errMsg = result?.message || `Failed for role ${role}`;
      if (calledFromCron) {
        logger.error(`Role ${role}: S3 MV ${mvName} failed - ${errMsg}`, {
          role,
          mvName,
          error: errMsg,
        });
      }
      throw new Error(errMsg);
    }

    results[role] = {
      message: result.message,
      recordCount: result.recordCount || 0,
    };

    if (calledFromCron) {
      const mvName = resolveMVName(role);
      const count = result.recordCount || 0;
      logger.info(`Role ${role}: S3 MV ${mvName} created with ${count} records`, {
        role,
        mvName,
        recordCount: count,
      });
    }
  }

  // Invalidate request cache for astra_report after successful refresh
  await invalidateCacheForReportKey('astra_report');

  return {
    message: 'All S3 materialized views refreshed successfully',
    roles: results,
  };
};

//#endregion [Refresh Materialized View]
