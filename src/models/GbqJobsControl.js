import { Model } from 'sequelize';

/**
 * GBQ Jobs Control - tracks BigQuery/GBQ job runs (e.g. ASTRA_GENIE_UAT_ASTRA_REPORT).
 * Used by the 8-min cron to decide when to run the 4 MV refresh jobs (when job_status = COMPLETED and created_at = today).
 */
export default (sequelize, DataTypes) => {
  class GbqJobsControl extends Model {
    static associate() {}
  }

  GbqJobsControl.init(
    {
      run_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      job_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      job_start_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      job_end_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      job_status: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      src_count: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      dest_count: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      reject_count: {
        type: DataTypes.INTEGER,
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
      modelName: 'GbqJobsControl',
      tableName: 'gbq_jobs_control',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    }
  );

  return GbqJobsControl;
};
