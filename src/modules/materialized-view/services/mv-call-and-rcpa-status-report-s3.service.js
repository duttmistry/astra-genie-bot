/**
 * Materialized View Service for Call and RCPA Status Report S3 Table
 * Creates materialized view for call_and_rcpa_status_report_s3 table
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR CALL AND RCPA STATUS REPORT S3]

/**
 * Create materialized view for call_and_rcpa_status_report_s3 table
 * Creates mv_call_and_rcpa_status_report with all columns from the S3 source table
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createCallAndRcpaStatusReportS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_call_and_rcpa_status_report`;

    /* istanbul ignore next */
    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        f.time_key,
        f.emp_position_cd,
        f.employee_cd,
        f.employee_name,
        f.division_code,
        f.emp_division,
        f.emp_hq_name,
        f.asm_alignment_id,
        f.asm_alignment_name,
        f.asm_emp_code,
        f.asm_emp_name,
        f.sm_alignment_id,
        f.sm_alignment_name,
        f.sm_emp_code,
        f.sm_emp_name,
        f.drl_customer_oce_id,
        f.cegedim_customer_id,
        f.doctor_name,
        f.classification_type,
        f.speciality_code,
        f.gsped_doc_rcpaed,
        f.gsp_doc_rcpaed_flag,
        f.rcpa_flag,
        f.rcpa_flag_mth,
        f.latest_rcpa_date,
        f.mth_brand_rcpaed,
        f.qtr_brand_rcpaed,
        f.asm_jcc,
        f.asm_jcc_qtr,
        f.rsm_jcc,
        f.rsm_jcc_qtr,
        f.sm_jcc,
        f.nsm_jcc,
        f.dh_jcc,
        f.vh_jcc,
        f.rsm_focused_doctor,
        f.asm_focused_doctor,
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
        f.doc_tagging,
        f.doc_tagging_flag,
        f.cis_score,
        f.physical_visit_made,
        f.digital_visit_made,
        f.number_of_quickbytes,
        f.number_rcpaed,
        f.drl_rcpa,
        f.comp_brand_count,
        f.comp_rcpa,
        f.mrk_potential,
        f.drl_target,
        f.pob_quantity,
        f.pob_order_value,
        v."CLUSTER_ACTUAL" AS vertical,
        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.call_and_rcpa_status_report_s3 f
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
      `✅ Call and RCPA Status Report S3 materialized view created successfully, records: ${count}`
    );
    logger.info(
      `Call and RCPA Status Report S3 materialized view created successfully, records: ${count}`
    );

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('call_and_rcpa_status_report_s3', 'call_and_rcpa_report');

    // Invalidate request cache for this report_key after successful MV refresh
    await invalidateCacheForReportKey('call_and_rcpa_report');

    return {
      success: true,
      message: 'Call and RCPA Status Report S3 materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create Call and RCPA Status Report S3 materialized view', error);
    logger.error('Failed to create Call and RCPA Status Report S3 materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Call and RCPA Status Report S3 materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR CALL AND RCPA STATUS REPORT S3]
