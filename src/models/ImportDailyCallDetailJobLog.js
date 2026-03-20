import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ImportDailyCallDetailJobLog extends Model {
    static associate() {
      // No associations for this log table
    }
  }

  ImportDailyCallDetailJobLog.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      ended_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'running',
      },
      total_records_inserted: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      files_processed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_files: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      batch_size: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      truncate_before_load: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      sync_to_daily_call_report_gbq_sync: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      request_id: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ImportDailyCallDetailJobLog',
      tableName: 'import_daily_call_detail_job_logs',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    }
  );

  return ImportDailyCallDetailJobLog;
};
