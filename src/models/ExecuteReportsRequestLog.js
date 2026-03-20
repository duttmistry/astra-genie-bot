import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class ExecuteReportsRequestLog extends Model {
    static associate(models) {
      ExecuteReportsRequestLog.belongsTo(models.ExportJob, {
        foreignKey: 'export_job_id',
        targetKey: 'job_id',
        as: 'exportJob',
      });
    }
  }

  ExecuteReportsRequestLog.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      request_payload: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      request_headers: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      request_datetime: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      response_body: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      response_datetime: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      export_job_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ExecuteReportsRequestLog',
      tableName: 'execute_reports_request_logs',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: false,
      freezeTableName: true,
    }
  );

  return ExecuteReportsRequestLog;
};


