'use strict';
import { Model } from 'sequelize';

const FREQUENCY = ['DAILY', 'WEEKLY', 'MONTHLY'];
const DAY_OF_WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export default (sequelize, DataTypes) => {
  class ReportSchedule extends Model {
    static associate(models) {
      // Optional: ReportSchedule.belongsTo(models.ReportMaster, { foreignKey: 'report_type', targetKey: 'key' });
    }
  }

  ReportSchedule.init(
    {
      id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      user_email: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      report_type: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      frequency: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      schedule_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      timezone: {
        type: DataTypes.STRING(64),
        allowNull: true,
        comment: 'IANA timezone e.g. Asia/Kolkata',
      },
      day_of_week: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      day_of_month: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      last_run_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      next_run_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      delivery_type: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Comma-separated delivery types e.g. entire_excel_report,summary',
      },
      filters: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: null,
        comment: 'Filters object to apply when executing scheduled report',
      },
      deleted_at: {
        type: DataTypes.DATE,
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
      modelName: 'ReportSchedule',
      tableName: 'report_schedules',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    }
  );

  ReportSchedule.FREQUENCY = FREQUENCY;
  ReportSchedule.DAY_OF_WEEK = DAY_OF_WEEK;

  return ReportSchedule;
};
