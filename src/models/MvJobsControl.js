import { Model } from 'sequelize';

/** @typedef {'SCHEDULED' | 'RUNNING' | 'COMPLETED' | 'FAILED'} MvJobStatus */
/** @typedef {'cron' | 'api'} MvJobTriggerType */

export default (sequelize, DataTypes) => {
  class MvJobsControl extends Model {
    static associate() {
      // No associations; control table for cron/API execution state per report
    }
  }

  MvJobsControl.init(
    {
      cron_id: {
        type: DataTypes.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      report_key: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      cron_name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      schedule_expression: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: 'SCHEDULED',
      },
      last_run_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      last_success_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      next_run_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      execution_duration_ms: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      last_trigger_type: {
        type: DataTypes.STRING(20),
        allowNull: true,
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
      modelName: 'MvJobsControl',
      tableName: 'mv_jobs_control',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    }
  );

  return MvJobsControl;
};
