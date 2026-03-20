'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class RcpaReportS3 extends Model {
    static associate(_models) {
      // No associations for now
    }
  }

  RcpaReportS3.init(
    {
      tm_id: { type: DataTypes.INTEGER, allowNull: true },
      tm_desc: { type: DataTypes.STRING(255), allowNull: true },
      tm_position: { type: DataTypes.INTEGER, allowNull: true },
      tm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      division: { type: DataTypes.STRING(255), allowNull: true },
      tm_hq_name: { type: DataTypes.STRING(255), allowNull: true },
      asm_id: { type: DataTypes.INTEGER, allowNull: true },
      asm_desc: { type: DataTypes.STRING(255), allowNull: true },
      asm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      asm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_id: { type: DataTypes.INTEGER, allowNull: true },
      rsm_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      rsm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      sm_id: { type: DataTypes.INTEGER, allowNull: true },
      sm_name: { type: DataTypes.STRING(255), allowNull: true },
      sm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      sm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      customer_oce_id: { type: DataTypes.INTEGER, allowNull: true },
      customer_id: { type: DataTypes.INTEGER, allowNull: true },
      customer_name: { type: DataTypes.STRING(255), allowNull: true },
      customer_classification: { type: DataTypes.STRING(255), allowNull: true },
      customer_speciality: { type: DataTypes.STRING(255), allowNull: true },
      customer_tagging: { type: DataTypes.STRING(255), allowNull: true },
      rsm_focused_flag: { type: DataTypes.STRING(255), allowNull: true },
      asm_focused_flag: { type: DataTypes.STRING(255), allowNull: true },
      asm_top_50_flag: { type: DataTypes.STRING(255), allowNull: true },
      rsm_top_50_flag: { type: DataTypes.STRING(255), allowNull: true },
      digicx_flag: { type: DataTypes.STRING(255), allowNull: true },
      medvol_flag: { type: DataTypes.STRING(255), allowNull: true },
      crm_doc_flag: { type: DataTypes.STRING(255), allowNull: true },
      super_core_plus_flag: { type: DataTypes.INTEGER, allowNull: true },
      super_core_flag: { type: DataTypes.INTEGER, allowNull: true },
      pv_addition_flag: { type: DataTypes.INTEGER, allowNull: true },
      pv_frequency_flag: { type: DataTypes.INTEGER, allowNull: true },
      div_super_core_flag: { type: DataTypes.INTEGER, allowNull: true },
      div_super_core_star_flag: { type: DataTypes.INTEGER, allowNull: true },
      dsc_regain_flag: { type: DataTypes.INTEGER, allowNull: true },
      sog_flag: { type: DataTypes.INTEGER, allowNull: true },
      sog_hvi_flag: { type: DataTypes.INTEGER, allowNull: true },
      tm_top_30_flag: { type: DataTypes.INTEGER, allowNull: true },
      top_70_hcp_compliance: { type: DataTypes.INTEGER, allowNull: true },
      asm_top_n_flag: { type: DataTypes.INTEGER, allowNull: true },
      aop_flag: { type: DataTypes.INTEGER, allowNull: true },
      brand_detail: { type: DataTypes.STRING(255), allowNull: true },
      rcpa_submitted_date: { type: DataTypes.DATE, allowNull: true },
      rcpa_time: { type: DataTypes.STRING(255), allowNull: true },
      rcpa_time_category: { type: DataTypes.STRING(255), allowNull: true },
      customer_category: { type: DataTypes.STRING(255), allowNull: true },
      drl_rcpa: { type: DataTypes.INTEGER, allowNull: true },
      comp_rcpa: { type: DataTypes.INTEGER, allowNull: true },
      drl_rcpa_val: { type: DataTypes.FLOAT, allowNull: true },
      comp_rcpa_val: { type: DataTypes.FLOAT, allowNull: true },
      time_key_desc: { type: DataTypes.STRING(255), allowNull: true },
      row_fp: { type: DataTypes.BIGINT, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'RcpaReportS3',
      tableName: 'rcpa_report_s3',
      schema: 'gg_india_sfe',
      primaryKey: false,
      hasPrimaryKeys: false,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
      underscored: false,
      paranoid: false,
    }
  );

  RcpaReportS3.removeAttribute('id');

  return RcpaReportS3;
};
