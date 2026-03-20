'use strict';

import { Model, TEXT } from 'sequelize';

export default (sequelize, DataTypes) => {
  class SampleAndPromoReportS3 extends Model {
    static associate(_models) {
      // No associations for now
    }
  }

  SampleAndPromoReportS3.init(
    {
      time_period: { type: DataTypes.STRING(255), allowNull: true },
      tm_position_id: { type: DataTypes.BIGINT, allowNull: true },
      tm_position_code: { type: DataTypes.STRING(255), allowNull: true },
      tm_id: { type: DataTypes.BIGINT, allowNull: true },
      tm_desc: { type: DataTypes.STRING(255), allowNull: true },
      division_code: { type: DataTypes.BIGINT, allowNull: true },
      division_name: { type: DataTypes.STRING(255), allowNull: true },
      tm_hq_id: { type: DataTypes.STRING(255), allowNull: true },
      tm_hq_name: { type: DataTypes.STRING(255), allowNull: true },
      asm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      asm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      asm: { type: DataTypes.STRING(255), allowNull: true },
      rsm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      rsm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm: { type: DataTypes.STRING(255), allowNull: true },
      sm_position_id: { type: DataTypes.STRING(255), allowNull: true },
      sm_position_name: { type: DataTypes.STRING(255), allowNull: true },
      sm: { type: DataTypes.STRING(255), allowNull: true },
      customer_oce_id: { type: DataTypes.BIGINT, allowNull: true },
      customer_id: { type: DataTypes.BIGINT, allowNull: true },
      customer_desc: { type: DataTypes.STRING(255), allowNull: true },
      customer_type: { type: DataTypes.STRING(255), allowNull: true },
      customer_classification: { type: DataTypes.STRING(255), allowNull: true },
      customer_speciality: { type: DataTypes.STRING(255), allowNull: true },
      customer_segment: { type: DataTypes.STRING(255), allowNull: true },
      customer_tagging: { type: DataTypes.TEXT, allowNull: true },
      sample_type: { type: DataTypes.STRING(255), allowNull: true },
      product_name: { type: DataTypes.STRING(255), allowNull: true },
      customer_category: { type: DataTypes.TEXT, allowNull: true },
      sample_quantity: { type: DataTypes.INTEGER, allowNull: true },
      super_core_plus_flag: { type: DataTypes.INTEGER, allowNull: true },
      super_core_flag: { type: DataTypes.INTEGER, allowNull: true },
      digicx_flag: { type: DataTypes.INTEGER, allowNull: true },
      medvol_flag: { type: DataTypes.INTEGER, allowNull: true },
      pv_addition_flag: { type: DataTypes.INTEGER, allowNull: true },
      pv_frequency_flag: { type: DataTypes.INTEGER, allowNull: true },
      div_super_core_flag: { type: DataTypes.INTEGER, allowNull: true },
      div_super_core_star_flag: { type: DataTypes.INTEGER, allowNull: true },
      dsc_regain_flag: { type: DataTypes.INTEGER, allowNull: true },
      sog_flag: { type: DataTypes.INTEGER, allowNull: true },
      sog_hvi_flag: { type: DataTypes.INTEGER, allowNull: true },
      ready_kare_flag: { type: DataTypes.INTEGER, allowNull: true },
      asm_focused_flag: { type: DataTypes.INTEGER, allowNull: true },
      rsm_focused_flag: { type: DataTypes.INTEGER, allowNull: true },
      asm_top_50_flag: { type: DataTypes.INTEGER, allowNull: true },
      rsm_top_50_flag: { type: DataTypes.INTEGER, allowNull: true },
      tm_top_30_flag: { type: DataTypes.INTEGER, allowNull: true },
      top_70_hcp_compliance: { type: DataTypes.INTEGER, allowNull: true },
      crm_doc_flag: { type: DataTypes.INTEGER, allowNull: true },
      asm_top_n_flag: { type: DataTypes.INTEGER, allowNull: true },
      aop_flag: { type: DataTypes.INTEGER, allowNull: true },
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
      modelName: 'SampleAndPromoReportS3',
      tableName: 'sample_and_promo_report_s3',
      schema: 'gg_india_sfe',
      hasPrimaryKeys: false,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
      underscored: false,
      paranoid: false,
    }
  );

  SampleAndPromoReportS3.removeAttribute('id');

  return SampleAndPromoReportS3;
};
