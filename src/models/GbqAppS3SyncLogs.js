'use strict';

import { Model, DataTypes } from 'sequelize';

export default (sequelize) => {
  class GbqAppS3SyncLogs extends Model {}

  GbqAppS3SyncLogs.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      process_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      total_record_count: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      file_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      file_name_prefix: {
        type: DataTypes.STRING(1024),
        allowNull: false,
      },
      file_type: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      gbq_start_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      gbq_end_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      app_started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      app_ended_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      app_status: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'pending',
      },
      app_success_sync_count: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      app_processed_records_count: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      app_success_file_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      app_fail_file_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      app_fail_reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      total_count_before_sync: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      total_count_after_sync: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      mv_refresh_status: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'pending',
      },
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
      modelName: 'GbqAppS3SyncLogs',
      tableName: 'gbq_app_s3_sync_logs',
      schema: 'gg_india_sfe',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      timestamps: true,
      freezeTableName: true,
      paranoid: false,
    }
  );

  return GbqAppS3SyncLogs;
};
