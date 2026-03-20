import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ImportDailyCallDetailJobLogsUsingWorker extends Model {
    static associate() {
      // No associations
    }
  }

  ImportDailyCallDetailJobLogsUsingWorker.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      request_id: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('processing', 'completed', 'failed'),
        allowNull: false,
        defaultValue: 'processing',
      },
      job_started_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      job_ended_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      total_records_inserted: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      files_processed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_files_count: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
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
      s3_prefix: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      use_worker_pool: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      max_concurrency: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      use_admin_workers: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
    },
    {
      sequelize,
      modelName: 'ImportDailyCallDetailJobLogsUsingWorker',
      tableName: 'import_daily_call_detail_job_logs_using_worker',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      freezeTableName: true,
    }
  );

  return ImportDailyCallDetailJobLogsUsingWorker;
};
