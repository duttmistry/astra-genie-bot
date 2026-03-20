import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ReportScheduleJobLog extends Model {
    static associate(models) {
      ReportScheduleJobLog.belongsTo(models.ReportSchedule, {
        foreignKey: 'report_schedule_id',
        targetKey: 'id',
        as: 'reportSchedule',
      });

      ReportScheduleJobLog.belongsTo(models.ExportJob, {
        foreignKey: 'export_job_id',
        targetKey: 'job_id',
        as: 'exportJob',
      });
    }
  }

  ReportScheduleJobLog.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      report_schedule_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      export_job_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'queued',
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      completed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      sharepoint_url: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      file_path: {
        type: DataTypes.STRING(512),
        allowNull: true,
      },
      file_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ReportScheduleJobLog',
      tableName: 'report_schedule_job_logs',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      freezeTableName: true,
    }
  );

  return ReportScheduleJobLog;
};

