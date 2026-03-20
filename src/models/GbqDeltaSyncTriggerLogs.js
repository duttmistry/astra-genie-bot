'use strict';

import { Model, DataTypes } from 'sequelize';

export default (sequelize) => {
  class GbqDeltaSyncTriggerLogs extends Model {}

  GbqDeltaSyncTriggerLogs.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      gbq_app_sync_log_ref_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      report_key: {
        type: DataTypes.STRING(255),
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
      total_insert_files_processed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_delete_files_processed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      insert_process_error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      delete_process_error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      total_inserted_records: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_deleted_records: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      insert_status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
      },
      delete_status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
      },
      is_full_load: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      total_records_to_insert: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      total_records_to_delete: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      view_refreshed: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'PENDING',
      },
    },
    {
      sequelize,
      modelName: 'GbqDeltaSyncTriggerLogs',
      tableName: 'gbq_delta_sync_trigger_logs',
      schema: 'gg_india_sfe',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      timestamps: true,
      freezeTableName: true,
      paranoid: false,
      underscored: false,
    }
  );

  return GbqDeltaSyncTriggerLogs;
};
