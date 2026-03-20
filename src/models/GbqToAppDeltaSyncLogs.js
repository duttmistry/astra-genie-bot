'use strict';

import { Model, DataTypes } from 'sequelize';

export default (sequelize) => {
  class GbqToAppDeltaSyncLogs extends Model {}

  GbqToAppDeltaSyncLogs.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      report_key: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      total_insert_files: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      total_delete_files: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      total_insert_records: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      total_delete_records: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      upload_timestamp: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'GbqToAppDeltaSyncLogs',
      tableName: 'gbq_to_app_delta_sync_logs',
      schema: 'gg_india_sfe',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      timestamps: false,
      freezeTableName: true,
      paranoid: false,
      underscored: false,
    }
  );

  return GbqToAppDeltaSyncLogs;
};
