'use strict';
import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ReportMaster extends Model {
    static associate(models) {
      ReportMaster.hasMany(models.ExportJob, {
        foreignKey: 'report_key',
        sourceKey: 'key',
        as: 'exportJobs',
      });
    }
  }

  ReportMaster.init(
    {
      title: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      key: {
        type: DataTypes.TEXT,
        allowNull: false,
        unique: true,
      },

      filters: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },

      category_title: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: 'Vision Report',
      },

      category_key: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: 'vision_report',
      },

      report_rank: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      last_gbq_data_sync_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ReportMaster',
      tableName: 'report_master',
      schema: 'gg_india_sfe',
      underscored: true,

      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return ReportMaster;
};
