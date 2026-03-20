'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ChemistMastersS3 extends Model {
    static associate(_models) {
      // No associations for now
    }
  }

  ChemistMastersS3.init(
    {
      emp_division: { type: DataTypes.STRING(255), allowNull: true },
      employee_cd: { type: DataTypes.BIGINT, allowNull: true },
      employee_name: { type: DataTypes.STRING(255), allowNull: true },
      emp_position_code: { type: DataTypes.BIGINT, allowNull: true },
      emp_position: { type: DataTypes.STRING(255), allowNull: true },
      emp_hq_id: { type: DataTypes.BIGINT, allowNull: true },
      emp_hq_name: { type: DataTypes.STRING(255), allowNull: true },
      address: { type: DataTypes.STRING(255), allowNull: true },
      asm_emp_name: { type: DataTypes.STRING(255), allowNull: true },
      asm_alignment_id: { type: DataTypes.STRING(255), allowNull: true },
      asm_alignment_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_emp_name: { type: DataTypes.STRING(255), allowNull: true },
      rsm_alignment_id: { type: DataTypes.STRING(255), allowNull: true },
      rsm_alignment_name: { type: DataTypes.STRING(255), allowNull: true },
      chemist_id: { type: DataTypes.BIGINT, allowNull: true },
      chemist_name: { type: DataTypes.STRING(255), allowNull: true },
      email: { type: DataTypes.STRING(255), allowNull: true },
      phone_number: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(255), allowNull: true },
      state: { type: DataTypes.STRING(255), allowNull: true },
      postal_code: { type: DataTypes.STRING(255), allowNull: true },
      time_key: { type: DataTypes.DATEONLY, allowNull: true },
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
      modelName: 'ChemistMastersS3',
      tableName: 'chemist_masters_s3',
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

  ChemistMastersS3.removeAttribute('id');

  return ChemistMastersS3;
};
