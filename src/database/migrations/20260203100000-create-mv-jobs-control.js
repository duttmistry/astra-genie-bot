'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'mv_jobs_control' },
      {
        cron_id: {
          type: Sequelize.BIGINT,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        report_key: {
          type: Sequelize.STRING(100),
          allowNull: false,
          unique: true,
          comment: 'Associated report identifier (e.g. astra_report, sample_and_promo)',
        },
        cron_name: {
          type: Sequelize.STRING(150),
          allowNull: false,
          comment: 'Logical name of cron job',
        },
        schedule_expression: {
          type: Sequelize.STRING(100),
          allowNull: false,
          comment: 'Cron schedule expression',
        },
        status: {
          type: Sequelize.STRING(30),
          allowNull: false,
          defaultValue: 'SCHEDULED',
          comment: 'SCHEDULED | RUNNING | COMPLETED | FAILED',
        },
        last_run_at: {
          type: Sequelize.DATE,
          allowNull: true,
          comment: 'Start time of the last execution (UTC)',
        },
        last_success_at: {
          type: Sequelize.DATE,
          allowNull: true,
          comment: 'Time of the last successful completion (UTC)',
        },
        next_run_at: {
          type: Sequelize.DATE,
          allowNull: true,
          comment: 'Next scheduled execution time (UTC)',
        },
        execution_duration_ms: {
          type: Sequelize.INTEGER,
          allowNull: true,
          comment: 'Duration of the last run in milliseconds',
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
          comment: 'Details of any error if the cron job failed',
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
          comment: 'Flag indicating whether the cron job is enabled or disabled',
        },
        last_trigger_type: {
          type: Sequelize.STRING(20),
          allowNull: true,
          comment: 'Last run trigger: cron | api',
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'mv_jobs_control' },
      ['status'],
      { name: 'idx_mv_jobs_control_status' }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'mv_jobs_control' });
  },
};
