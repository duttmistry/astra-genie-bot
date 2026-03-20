'use strict';

import { Model, DataTypes } from 'sequelize';

export default (sequelize) => {
  class MvRsmAstraReport extends Model {}

  MvRsmAstraReport.init(
    {
      /* =========================
         Core Identifiers
      ========================= */

      time_key: {
        type: DataTypes.DATE,
      },

      role: {
        type: DataTypes.STRING,
      },

      /* =========================
         TM (PSR) Details
      ========================= */

      tm_position_id: DataTypes.STRING,
      tm_position_name: DataTypes.STRING,
      tm_id: DataTypes.STRING,
      tm_name: DataTypes.STRING,

      tm_hq_id: DataTypes.STRING,
      tm_hq_name: DataTypes.STRING,

      /* =========================
         Hierarchy
      ========================= */

      asm_position_id: DataTypes.STRING,
      asm_position_name: DataTypes.STRING,
      asm_id: DataTypes.STRING,
      asm_name: DataTypes.STRING,

      rsm_position_id: DataTypes.STRING,
      rsm_position_name: DataTypes.STRING,
      rsm_id: DataTypes.STRING,
      rsm_name: DataTypes.STRING,

      sm_position_id: DataTypes.STRING,
      sm_position_name: DataTypes.STRING,
      sm_id: DataTypes.STRING,
      sm_name: DataTypes.STRING,

      /* =========================
         Org Info
      ========================= */

      vertical: DataTypes.STRING,
      division_code: DataTypes.STRING,
      division_name: DataTypes.STRING,
      state: DataTypes.STRING,

      /* =========================
         KPI Columns (TEXT)
         ⚠️ Keep TEXT – values are mixed (%, date, numbers)
      ========================= */

      total_lb_scores: DataTypes.TEXT,
      visit_frequency_compliance: DataTypes.TEXT,
      core_doc_rcpa_monthly_with_brands_division_mandate: DataTypes.TEXT,
      e_detailed_doc_calls: DataTypes.TEXT,
      total_chemist_calls: DataTypes.TEXT,
      all_unique_doc_rcpa_quarterly: DataTypes.TEXT,
      bonus_sample_promo_utilization: DataTypes.TEXT,
      gsp_dr_rcpa_monthly: DataTypes.TEXT,
      doctor_coverage: DataTypes.TEXT,
      bonus_visit_frequency_compliance: DataTypes.TEXT,
      bonus_doctor_coverage: DataTypes.TEXT,
      pob_no_of_counters: DataTypes.TEXT,
      pob_value: DataTypes.TEXT,
      pob_units: DataTypes.TEXT,
      all_unique_doc_rcpa_monthly_qc: DataTypes.TEXT,
      bonus_pob: DataTypes.TEXT,
      all_doc_rcpa_monthly: DataTypes.TEXT,
      doctor_call_avg_score: DataTypes.TEXT,
      mtp_adherence: DataTypes.TEXT,
      camp_execution: DataTypes.TEXT,
      bonus_camp_execution: DataTypes.TEXT,
      gsp_status: DataTypes.TEXT,

      pct_vf_compliance_phygital: DataTypes.TEXT,
      pct_vf_compliance_physical: DataTypes.TEXT,
      pct_doctor_coverage_phygital: DataTypes.TEXT,
      pct_doctor_coverage_physical: DataTypes.TEXT,
      pct_digital_calls: DataTypes.TEXT,
      pct_discount: DataTypes.TEXT,
      pct_sales_return: DataTypes.TEXT,

      gsp_date: DataTypes.TEXT,
      gsp_submission_date: DataTypes.TEXT,
      field_working_days: DataTypes.TEXT,

      total_doctors: DataTypes.TEXT,
      core_doctors: DataTypes.TEXT,
      gsp_doctors: DataTypes.TEXT,

      tm_new_joinee: DataTypes.TEXT,
      tm_date_of_joining: DataTypes.TEXT,
      vacant_position_flag: DataTypes.TEXT,
      vacancy_days: DataTypes.TEXT,
      surplus_position_flag: DataTypes.TEXT,

      discount_rs: DataTypes.TEXT,
      sales_return_rs: DataTypes.TEXT,
      gsp_target_rs: DataTypes.TEXT,
      gsp_rs: DataTypes.TEXT,

      target_sales: DataTypes.TEXT,
      primary_sales: DataTypes.TEXT,
      secondary_sales: DataTypes.TEXT,

      doh: DataTypes.TEXT,
    },
    {
      sequelize,
      modelName: 'MvRsmAstraReport',
      tableName: 'mv_rsm_astra_report',
      schema: 'gg_india_sfe',

      timestamps: false,
      freezeTableName: true,
      paranoid: false,
      underscored: false,
    }
  );

  return MvRsmAstraReport;
};
