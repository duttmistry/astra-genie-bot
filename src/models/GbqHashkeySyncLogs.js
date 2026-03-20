'use strict';

import { Model, DataTypes } from 'sequelize';

export default (sequelize) => {
  class GbqHashkeySyncLogs extends Model {}

  GbqHashkeySyncLogs.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      report_type: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      batch_size: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      total_files_to_upload: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_file_uploaded: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      job_started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      job_ended_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'pending',
      },
      total_records: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 'pending',
      },
    },
    {
      sequelize,
      modelName: 'GbqHashkeySyncLogs',
      tableName: 'gbq_hashkey_sync_logs',
      schema: 'gg_india_sfe',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      timestamps: false,
      freezeTableName: true,
      paranoid: false,
      underscored: false,
    }
  );

  return GbqHashkeySyncLogs;
};
