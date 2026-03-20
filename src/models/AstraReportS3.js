'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class AstraReportS3 extends Model {
    static associate(_models) {
      // No associations (reporting / denormalized table)
    }
  }

  AstraReportS3.init(
    {
      time_key: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      psr_position_id: DataTypes.BIGINT,
      psr_position_name: DataTypes.TEXT,
      psr_emp_id: DataTypes.BIGINT,
      psr_name: DataTypes.TEXT,

      division_code: DataTypes.TEXT,
      division_name: DataTypes.TEXT,

      psr_hq_id: DataTypes.BIGINT,
      psr_hq_name: DataTypes.TEXT,

      asm_position_id: DataTypes.BIGINT,
      asm_position_name: DataTypes.TEXT,
      asm_emp_id: DataTypes.BIGINT,
      asm_name: DataTypes.TEXT,

      rsm_position_id: DataTypes.BIGINT,
      rsm_position_name: DataTypes.TEXT,
      rsm_emp_id: DataTypes.BIGINT,
      rsm_name: DataTypes.TEXT,
      rsm_category: DataTypes.TEXT,

      sm_position_id: DataTypes.BIGINT,
      sm_position_name: DataTypes.TEXT,
      sm_emp_id: DataTypes.BIGINT,
      sm_name: DataTypes.TEXT,

      nsm_position_id: DataTypes.BIGINT,
      nsm_position_name: DataTypes.TEXT,
      nsm_emp_id: DataTypes.BIGINT,
      nsm_name: DataTypes.TEXT,

      dh_position_id: DataTypes.BIGINT,
      dh_position_name: DataTypes.TEXT,
      dh_emp_id: DataTypes.BIGINT,
      dh_name: DataTypes.TEXT,

      vh_position_id: DataTypes.BIGINT,
      vh_position_name: DataTypes.TEXT,
      vh_emp_id: DataTypes.BIGINT,
      vh_name: DataTypes.TEXT,

      state: DataTypes.TEXT,
      vertical: DataTypes.TEXT,

      tech_kpi_name: DataTypes.TEXT,
      sfe_business_kpi: DataTypes.TEXT,
      kpi_value: DataTypes.TEXT,

      current_flg: DataTypes.TEXT,
      kpi_category: DataTypes.TEXT,

      kpi_category_order: DataTypes.BIGINT,
      kpi_order: DataTypes.BIGINT,

      cohort_name: DataTypes.TEXT,
      kpi_format: DataTypes.TEXT,

      role: {
        type: DataTypes.TEXT,
        field: 'role', // reserved keyword safe mapping
      },

      mandate: DataTypes.TEXT,
      row_fp: DataTypes.BIGINT,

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
      modelName: 'AstraReportS3',
      tableName: 'astra_report_s3',
      schema: 'gg_india_sfe',
      primaryKey: false,
      hasPrimaryKeys: false,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    }
  );

  // Table does not have an 'id' column; disable Sequelize's default id
  AstraReportS3.removeAttribute('id');

  return AstraReportS3;
};
