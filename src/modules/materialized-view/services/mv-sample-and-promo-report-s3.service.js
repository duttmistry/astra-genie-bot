/**
 * Materialized View Service for Sample and Promo Report S3 Table
 * Creates materialized view for sample_and_promo_report_s3 table (lowercase columns)
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR SAMPLE AND PROMO REPORT S3]

/**
 * Create materialized view for sample_and_promo_report_s3 table
 * Creates mv_sample_and_promo_report with all columns from the S3 source table (lowercase)
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createSampleAndPromoReportS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_sample_and_promo_report`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        /* =========================
           BASE COLUMNS (direct from S3 table)
        ========================= */
        (
          DATE_TRUNC('month', TO_DATE('01-' || f.time_period, 'DD-Mon-YY'))
          + INTERVAL '1 month'
          - INTERVAL '1 day'
        )::timestamp AT TIME ZONE 'UTC' AS time_key,
        f.tm_position_id,
        f.tm_position_code,
        f.tm_id,
        f.tm_desc,
        f.division_code,
        f.division_name,
        f.tm_hq_id,
        f.tm_hq_name,
        f.asm_position_id,
        f.asm_position_name,
        f.asm,
        f.rsm_position_id,
        f.rsm_position_name,
        f.rsm,
        f.sm_position_id,
        f.sm_position_name,
        f.sm,
        f.customer_oce_id,
        f.customer_id,
        COALESCE(f.customer_desc, 'NA')         AS customer_desc,
        COALESCE(f.customer_type, 'NA')         AS customer_type,
        COALESCE(f.customer_classification, 'NA') AS customer_classification,
        COALESCE(f.customer_speciality, 'NA')   AS customer_speciality,
        COALESCE(f.customer_segment, 'NA')      AS customer_segment,
        COALESCE(f.customer_tagging, 'NA')      AS customer_tagging,
        f.sample_type,
        COALESCE(f.product_name, 'NA')          AS product_name,
        COALESCE(f.customer_category, 'NA')     AS customer_category,
        f.sample_quantity,
        f.super_core_plus_flag,
        f.super_core_flag,
        f.digicx_flag,
        f.medvol_flag,
        f.pv_addition_flag,
        f.pv_frequency_flag,
        f.div_super_core_flag,
        f.div_super_core_star_flag,
        f.dsc_regain_flag,
        f.sog_flag,
        f.sog_hvi_flag,
        f.ready_kare_flag,
        f.asm_focused_flag,
        f.rsm_focused_flag,
        f.asm_top_50_flag,
        f.rsm_top_50_flag,
        f.tm_top_30_flag,
        f.top_70_hcp_compliance,
        f.crm_doc_flag,
        f.asm_top_n_flag,
        f.aop_flag,
        f.row_fp,

        /* =========================
           DERIVED PRODUCT TYPE
        ========================= */
        CASE
          WHEN UPPER(COALESCE(f.sample_type, '')) = 'SAMPLE'                   THEN 'SAMPLE'
          WHEN UPPER(COALESCE(f.sample_type, '')) IN ('PROMOTIONAL', 'PROMO') THEN 'PROMO'
          ELSE 'NA'
        END                                     AS product_type,

        /* Alias for quantity */
        f.sample_quantity                       AS quantity,

        /* Vertical (from gbq_vertical_division_mapping) */
        v."CLUSTER_ACTUAL"                      AS vertical,

        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.sample_and_promo_report_s3 f
      LEFT JOIN (
        SELECT "DIVISION_CODE", "CLUSTER_ACTUAL"
        FROM (
          SELECT "DIVISION_CODE", "CLUSTER_ACTUAL",
            ROW_NUMBER() OVER (PARTITION BY "DIVISION_CODE" ORDER BY "LOAD_DATE" DESC NULLS LAST, "TIME_KEY" DESC NULLS LAST) AS rn
          FROM ${env.DB_SCHEMA}.gbq_vertical_division_mapping
        ) t
        WHERE rn = 1
      ) v ON f.division_code = v."DIVISION_CODE";
    `;

    await sequelize.query(sql);

    // Get record count
    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    console.log(
      `✅ Sample and Promo Report S3 materialized view created successfully, records: ${count}`
    );
    logger.info(
      `Sample and Promo Report S3 materialized view created successfully, records: ${count}`
    );

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('sample_and_promo_report_s3', 'sample_and_promo');

    // Invalidate request cache for this report_key after successful MV refresh
    await invalidateCacheForReportKey('sample_and_promo');

    return {
      success: true,
      message: 'Sample and Promo Report S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create Sample and Promo Report S3 materialized view', error);
    logger.error('Failed to create Sample and Promo Report S3 materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Sample and Promo Report S3 materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR SAMPLE AND PROMO REPORT S3]
