/**
 * Materialized View Service for Daily Call Detail Report
 * Creates materialized view for daily_call_detail_report table
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR DAILY CALL DETAIL REPORT]

/**
 * Create materialized view for daily_call_detail_report table
 * Creates mv_daily_call_detail_report with all columns from the source table
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createDailyCallDetailReportMV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_daily_call_detail_report`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        f."EMPLOYEE_CD" AS employee_cd,
        f."EMPLOYEE_NAME" AS employee_name,
        f."EMPLOYEE_NAME_DESC" AS employee_name_desc,
        f."EMP_POSITION_CODE" AS emp_position_code,
        f."EMP_POSITION" AS emp_position,
        f."EMP_HQ_ID" AS emp_hq_id,
        f."DIVISION_CODE" AS division_code,
        f."EMP_DIVISION" AS emp_division,
        f.div_code AS div_code,
        f."ASM_EMP_CODE" AS asm_emp_code,
        f."ASM_EMP_NAME" AS asm_emp_name,
        f."ASM_EMP_NAME_1" AS asm_emp_name_1,
        f."ASM_ALIGNMENT_ID" AS asm_alignment_id,
        f."ASM_ALIGNMENT_NAME" AS asm_alignment_name,
        f."RSM_EMP_CODE" AS rsm_emp_code,
        f."RSM_EMP_NAME" AS rsm_emp_name,
        f."RSM_EMP_NAME_1" AS rsm_emp_name_1,
        f."RSM_ALIGNMENT_ID" AS rsm_alignment_id,
        f."RSM_ALIGNMENT_NAME" AS rsm_alignment_name,
        f."SM_EMP_CODE" AS sm_emp_code,
        f."SM_EMP_NAME" AS sm_emp_name,
        f."SM_EMP_NAME_1" AS sm_emp_name_1,
        f."SM_ALIGNMENT_ID" AS sm_alignment_id,
        f."SM_ALIGNMENT_NAME" AS sm_alignment_name,
        f."NSM_ALIGNMENT_ID" AS nsm_alignment_id,
        f."DH_ALIGNMENT_ID" AS dh_alignment_id,
        f."VH_ALIGNMENT_ID" AS vh_alignment_id,
        f."TIME_KEY" AS time_key,
        f."TIME_KEY_DESC" AS time_key_desc,
        f."TIME_id" AS time_id,
        f."TIME_DESC" AS time_desc,
        f."EMP_HQ_NAME" AS emp_hq_name,
        f."DRL_CUSTOMER_OCE_ID" AS drl_customer_oce_id,
        f."CEGEDIM_CUSTOMER_ID" AS cegedim_customer_id,
        f."DOCTOR_NAME" AS doctor_name,
        f."DOCTOR_NAME_DESC" AS doctor_name_desc,
        f."SPECIALITY_DESC" AS speciality_desc,
        f."CLASSIFICATION_TYPE" AS classification_type,
        f."DOCTOR_SEGMENT" AS doctor_segment,
        f."DOCTOR_TAGGING" AS doctor_tagging,
        f."CUSTOMER_TYPE" AS customer_type,
        f."DOCTOR_CATEGORY" AS doctor_category,
        f."CALL_SUBMIT_DATE" AS call_submit_date,
        f."EVENT_DATE" AS event_date,
        f."CALL_EVENT_TIME" AS call_event_time,
        f."CALL_EVENT_TIME_CATEGORY" AS call_event_time_category,
        f."CALL_EVENT_TIME_CATEGORY_DESC" AS call_event_time_category_desc,
        f."CALL_EVENT_TIME_SLOT" AS call_event_time_slot,
        f."CEGEDIM_EVENT_ID" AS cegedim_event_id,
        f."SOURCE" AS source,
        f."JCC_FLG" AS jcc_flg,
        f."JCC_NAME_ASM" AS jcc_name_asm,
        f."JCC_NAME_RSM" AS jcc_name_rsm,
        f."JCC_NAME_SM" AS jcc_name_sm,
        f."JCC_NAME_NSM" AS jcc_name_nsm,
        f."JCC_NAME_DH" AS jcc_name_dh,
        f."JCC_NAME_VH" AS jcc_name_vh,
        f."TIME_id_1" AS time_id_1,
        f."TIME_DESC_1" AS time_desc_1,
        f."E_DETAIL_FLG" AS e_detail_flg,
        f."E_DETAIL_FLG_desc" AS e_detail_flg_desc,
        f."SUPER_CORE_PLUS_FLAG" AS super_core_plus_flag,
        f."SUPER_CORE_FLAG" AS super_core_flag,
        f."DIGICX_FLAG" AS digicx_flag,
        f."MEDVOL_FLAG" AS medvol_flag,
        f."PV_ADDITION_FLAG" AS pv_addition_flag,
        f."PV_FREQUENCY_FLAG" AS pv_frequency_flag,
        f."DIV_SUPER_CORE_FLAG" AS div_super_core_flag,
        f."DIV_SUPER_CORE_STAR_FLAG" AS div_super_core_star_flag,
        f."DSC_REGAIN_FLAG" AS dsc_regain_flag,
        f."SOG_FLAG" AS sog_flag,
        f."SOG_HVI_FLAG" AS sog_hvi_flag,
        f."READY_KARE_FLAG" AS ready_kare_flag,
        f."ASM_FOCUSED_FLAG" AS asm_focused_flag,
        f."RSM_FOCUSED_FLAG" AS rsm_focused_flag,
        f."ASM_TOP_50_FLAG" AS asm_top_50_flag,
        f."RSM_TOP_50_FLAG" AS rsm_top_50_flag,
        f."TM_TOP_30_FLAG" AS tm_top_30_flag,
        f."CRM_DOC_FLAG" AS crm_doc_flag,
        f."ASM_TOP_N_FLAG" AS asm_top_n_flag,
        f."AOP_FLAG" AS aop_flag,
        f."POB_VALUE" AS pob_value,
        f."POB_UNITS" AS pob_units,
        f."POB_ORDERS" AS pob_orders,
        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.daily_call_detail_report f
      `;
      // LEFT JOIN (
      //   SELECT "DIVISION_CODE", "CLUSTER_ACTUAL"
      //   FROM (
      //     SELECT "DIVISION_CODE", "CLUSTER_ACTUAL",
      //       ROW_NUMBER() OVER (PARTITION BY "DIVISION_CODE" ORDER BY "LOAD_DATE" DESC NULLS LAST, "TIME_KEY" DESC NULLS LAST) AS rn
      //     FROM ${env.DB_SCHEMA}.gbq_vertical_division_mapping
      //   ) t
      //   WHERE rn = 1
      // ) v ON f."DIVISION_CODE" = v."DIVISION_CODE";

    await sequelize.query(sql);

    // Get record count
    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    console.log(
      `✅ Daily Call Detail Report materialized view created successfully, records: ${count}`
    );
    logger.info(
      `Daily Call Detail Report materialized view created successfully, records: ${count}`
    );

    // Update last_gbq_data_sync_date
    await updateLastGbqSyncDate('daily_call_detail_report', 'daily_call_report');

    // Invalidate request cache for this report_key after successful MV refresh
    await invalidateCacheForReportKey('daily_call_report');

    return {
      success: true,
      message: 'Daily Call Detail Report materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('❌ Failed to create Daily Call Detail Report materialized view', error);
    logger.error('Failed to create Daily Call Detail Report materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Daily Call Detail Report materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR DAILY CALL DETAIL REPORT]
