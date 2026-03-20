'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class HcpMastersS3 extends Model {
    static associate(_models) {
      // No associations for now
    }
  }

  HcpMastersS3.init(
    {
      emp_division: { type: DataTypes.STRING(255), allowNull: true },
      employee_cd: { type: DataTypes.BIGINT, allowNull: true },
      employee_name: { type: DataTypes.STRING(255), allowNull: true },
      emp_position_cd: { type: DataTypes.BIGINT, allowNull: true },
      emp_position: { type: DataTypes.STRING(255), allowNull: true },
      emp_hq_id: { type: DataTypes.INTEGER, allowNull: true },
      emp_hq_name: { type: DataTypes.STRING(255), allowNull: true },
      full_address: { type: DataTypes.TEXT, allowNull: true },
      asm_emp_name: { type: DataTypes.STRING(255), allowNull: true },
      asm_alignment_id: { type: DataTypes.STRING(255), allowNull: true },
      asm_alignment_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_emp_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_alignment_id: { type: DataTypes.STRING(255), allowNull: true },
      rsm_alignment_name: { type: DataTypes.STRING(255), allowNull: true },
      cegedim_customer_id: { type: DataTypes.BIGINT, allowNull: true },
      drl_customer_oce_id: { type: DataTypes.BIGINT, allowNull: true },
      atf_id: { type: DataTypes.STRING(255), allowNull: true },
      aop_flag: { type: DataTypes.INTEGER, allowNull: true },
      doctor_name: { type: DataTypes.STRING(255), allowNull: true },
      classification_type: { type: DataTypes.STRING(255), allowNull: true },
      speciality_desc: { type: DataTypes.STRING(255), allowNull: true },
      segment_name: { type: DataTypes.STRING(255), allowNull: true },
      brand_segmentation: { type: DataTypes.TEXT, allowNull: true },
      activitytagging: { type: DataTypes.TEXT, allowNull: true },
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
      email: { type: DataTypes.STRING(255), allowNull: true },
      phone_number: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(255), allowNull: true },
      state: { type: DataTypes.STRING(255), allowNull: true },
      locality_name: { type: DataTypes.STRING(255), allowNull: true },
      postal_code: { type: DataTypes.STRING(255), allowNull: true },
      time_key: { type: DataTypes.DATE, allowNull: true },
      vh_emp_name: { type: DataTypes.STRING(255), allowNull: true },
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
      tableName: 'hcp_masters_s3',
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

  HcpMastersS3.removeAttribute('id');

  return HcpMastersS3;
};
