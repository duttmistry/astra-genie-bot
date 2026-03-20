/**
 * Materialized View Service for RCPA Report S3 Table
 * Creates materialized view for call_and_rcpa_status_report_s3 table.
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR RCPA REPORT S3]

/**
 * Create materialized view for the RCPA report S3 table.
 * Keeps the same MV and report key currently used by the Call and RCPA report flow.
 *
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createRcpaReportS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_rcpa_report_s3`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
       /* =========================
           BASE COLUMNS (direct from S3 table)
        ========================= */
        (
          DATE_TRUNC('month', TO_DATE('01-' ||  f.time_key_desc, 'DD-Mon-YY'))
          + INTERVAL '1 month'
          - INTERVAL '1 day'
        )::timestamp AT TIME ZONE 'UTC' AS time_key,
        f.tm_id,
        f.tm_desc,
        f.tm_position,
        f.tm_position_name,
        f.division,
        pc."DIVISION_CODE" AS division_code,
        f.tm_hq_name,
        f.asm_id,
        f.asm_desc,
        f.asm_position_id,
        f.asm_position_name,
        f.rsm_id,
        f.rsm_name,
        f.rsm_position_id,
        f.rsm_position_name,
        f.sm_id,
        f.sm_name,
        f.sm_position_id,
        f.sm_position_name,
        f.customer_oce_id,
        f.customer_id,
        f.customer_name,
        f.customer_classification,
        f.customer_speciality,
        f.customer_tagging,
        f.rsm_focused_flag,
        f.asm_focused_flag,
        f.asm_top_50_flag,
        f.rsm_top_50_flag,
        f.digicx_flag,
        f.medvol_flag,
        f.crm_doc_flag,
        f.super_core_plus_flag,
        f.super_core_flag,
        f.pv_addition_flag,
        f.pv_frequency_flag,
        f.div_super_core_flag,
        f.div_super_core_star_flag,
        f.dsc_regain_flag,
        f.sog_flag,
        f.sog_hvi_flag,
        f.tm_top_30_flag,
        f.top_70_hcp_compliance,
        f.asm_top_n_flag,
        f.aop_flag,
        f.brand_detail,
        f.rcpa_submitted_date,
        f.rcpa_time,
        f.rcpa_time_category,
        f.customer_category,
        f.drl_rcpa,
        f.comp_rcpa,
        f.drl_rcpa_val,
        f.comp_rcpa_val,
        f.time_key_desc,
        f.row_fp,
        v."CLUSTER_ACTUAL"                   AS vertical
      FROM ${env.DB_SCHEMA}.rcpa_report_s3 f
      LEFT JOIN LATERAL (
        SELECT "EMP_POSITION_CODE", "DIVISION_CODE"
        FROM ${env.DB_SCHEMA}."PC_HIERARCHY"
        WHERE "EMP_POSITION_CODE"::text = f.tm_position::text
          AND ("TIME_KEY" IS NULL OR "TIME_KEY"::text <= f.time_key_desc::text)
        ORDER BY "TIME_KEY" DESC NULLS LAST, row_fp DESC NULLS LAST
        LIMIT 1
      ) pc ON true
      LEFT JOIN (
        SELECT "DIVISION_CODE", "CLUSTER_ACTUAL"
        FROM (
          SELECT "DIVISION_CODE", "CLUSTER_ACTUAL",
            ROW_NUMBER() OVER (
              PARTITION BY "DIVISION_CODE"
              ORDER BY "LOAD_DATE" DESC NULLS LAST,
                       "TIME_KEY"  DESC NULLS LAST
            ) AS rn
          FROM ${env.DB_SCHEMA}.gbq_vertical_division_mapping
        ) t
        WHERE rn = 1
      ) v
        ON (pc."DIVISION_CODE" IS NOT NULL AND pc."DIVISION_CODE"::text = v."DIVISION_CODE"::text)
        OR (pc."DIVISION_CODE" IS NULL AND f.division::text = v."DIVISION_CODE"::text);
    `;

    await sequelize.query(sql);

    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    console.log(`âœ… RCPA Report S3 materialized view created successfully, records: ${count}`);
    logger.info(`RCPA Report S3 materialized view created successfully, records: ${count}`);

    await updateLastGbqSyncDate('rcpa_report_s3', 'rcpa');
    await invalidateCacheForReportKey('rcpa');

    return {
      success: true,
      message: 'RCPA Report S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('âŒ Failed to create RCPA Report S3 materialized view', error);
    logger.error('Failed to create RCPA Report S3 materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'RCPA Report S3 materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR RCPA REPORT S3]
