import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ExportJob extends Model {
    static associate(models) {
      ExportJob.belongsTo(models.ReportMaster, {
        foreignKey: 'report_key',
        targetKey: 'key',
        as: 'reportMaster',
      });
    }
  }

  ExportJob.init(
    {
      job_id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      status: {
        type: DataTypes.ENUM(
          'queued',
          'processing',
          'generating_file',
          'running',
          'completed',
          'failed',
          'expired'
        ),
        allowNull: false,
        defaultValue: 'queued',
      },
      payload: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      file_path: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      file_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      sharepoint_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      job_type: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      report_key: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      is_data_available: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      pending_report: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      is_report_schedule: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      error_message: {
        type: DataTypes.TEXT,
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
      modelName: 'ExportJob',
      tableName: 'export_jobs',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      freezeTableName: true,
    }
  );

  return ExportJob;
};
