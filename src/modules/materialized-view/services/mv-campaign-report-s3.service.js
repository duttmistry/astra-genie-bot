/**
 * Materialized View Service for Campaign Report S3 Table
 * Creates materialized view for campaign_report_s3 table (lowercase columns)
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR CAMPAIGN REPORT S3]

/**
 * Create materialized view for campaign_report_s3 table
 * Creates mv_campaign_report with all columns from the S3 source table (lowercase)
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createCampaignReportS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_campaign_report`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        (
          DATE_TRUNC('month', TO_DATE('01-' || f.time_key, 'DD-Mon-YY'))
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
        f.customer_name,
        f.customer_speciality,
        f.customer_classification,
        f.customer_tagging,
        COALESCE(f.campaign_name, 'NA')                           AS campaign_name,
        COALESCE(f.campaign_activity_date::text, 'NA')            AS campaign_activity_date,
        f.doctor_category,
        f.month_period,
        f.call_event_time_slot,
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
        v."CLUSTER_ACTUAL" AS vertical,
        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.campaign_report_s3 f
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
      `✅ Campaign Report S3 materialized view created successfully, records: ${count}`
    );
    logger.info(
      `Campaign Report S3 materialized view created successfully, records: ${count}`
    );

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('campaign_report_s3', 'campaign_detail');

    // Invalidate request cache for this report_key after successful MV refresh
    await invalidateCacheForReportKey('campaign_detail');

    return {
      success: true,
      message: 'Campaign Report S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create Campaign Report S3 materialized view', error);
    logger.error('Failed to create Campaign Report S3 materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Campaign Report S3 materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR CAMPAIGN REPORT S3]
