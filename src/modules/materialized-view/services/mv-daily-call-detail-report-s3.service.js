/**
 * Materialized View Service for Daily Call Detail Report S3 Table
 * Creates materialized view for daily_call_detail_report_s3 table
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR DAILY CALL DETAIL REPORT S3]

/**
 * Create materialized view for daily_call_detail_report_s3 table
 * Creates mv_daily_call_detail_report with all columns from the S3 source table
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createDailyCallDetailReportS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_daily_call_detail_report`;

    /* istanbul ignore next */
    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        f.employee_cd,
        f.employee_name,
        f.employee_name_desc,
        f.emp_position_code,
        f.emp_position,
        f.emp_hq_id,
        f.division_code,
        f.emp_division,
        f.div_code,
        f.asm_emp_code,
        f.asm_emp_name,
        f.asm_emp_name_1,
        f.asm_alignment_id,
        f.asm_alignment_name,
        f.rsm_emp_code,
        f.rsm_emp_name,
        f.rsm_emp_name_1,
        f.rsm_alignment_id,
        f.rsm_alignment_name,
        f.sm_emp_code,
        f.sm_emp_name,
        f.sm_emp_name_1,
        f.sm_alignment_id,
        f.sm_alignment_name,
        f.nsm_alignment_id,
        f.dh_alignment_id,
        f.vh_alignment_id,
        f.time_key,
        f.time_key_desc,
        f.time_id,
        f.time_desc,
        f.emp_hq_name,
        f.drl_customer_oce_id,
        f.cegedim_customer_id,
        f.doctor_name,
        f.doctor_name_desc,
        f.speciality_desc,
        f.classification_type,
        f.doctor_segment,
        f.doctor_tagging,
        f.customer_type,
        f.doctor_category,
        f.call_submit_date,
        f.event_date,
        f.call_event_time,
        f.call_event_time_category,
        f.call_event_time_category_desc,
        f.call_event_time_slot,
        f.cegedim_event_id,
        f.source,
        f.jcc_flg,
        f.jcc_name_asm,
        f.jcc_name_rsm,
        f.jcc_name_sm,
        f.jcc_name_nsm,
        f.jcc_name_dh,
        f.jcc_name_vh,
        f.time_id_1,
        f.time_desc_1,
        f.e_detail_flg,
        f.e_detail_flg_desc,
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
        f.crm_doc_flag,
        f.asm_top_n_flag,
        f.aop_flag,
        f.pob_value,
        f.pob_units,
        f.pob_orders,
        v."CLUSTER_ACTUAL" AS vertical,
        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.daily_call_detail_report_s3 f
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
      `✅ Daily Call Detail Report S3 materialized view created successfully, records: ${count}`
    );
    logger.info(
      `Daily Call Detail Report S3 materialized view created successfully, records: ${count}`
    );

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('daily_call_detail_report_s3', 'daily_call_report');

    // Invalidate request cache for this report_key after successful MV refresh
    await invalidateCacheForReportKey('daily_call_report');

    return {
      success: true,
      message: 'Daily Call Detail Report S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create Daily Call Detail Report S3 materialized view', error);
    logger.error('Failed to create Daily Call Detail Report S3 materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Daily Call Detail Report S3 materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR DAILY CALL DETAIL REPORT S3]
