'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'mv_refresh_runs' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        report_key: {
          type: Sequelize.TEXT,
          allowNull: false,
          comment: 'Report key e.g. astra_report, sample_and_promo, daily_call_report, call_and_rcpa_report',
        },
        trigger_type: {
          type: Sequelize.ENUM('cron', 'api'),
          allowNull: false,
          comment: 'Whether the refresh was triggered by cron or API',
        },
        job_name: {
          type: Sequelize.TEXT,
          allowNull: true,
          comment: 'Cron job name e.g. refresh-astra-report-mv (null when trigger_type is api)',
        },
        status: {
          type: Sequelize.ENUM('running', 'completed', 'failed'),
          allowNull: false,
          defaultValue: 'running',
        },
        is_ongoing: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
          comment: 'True while refresh is in progress, false when ended',
        },
        started_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        ended_at: {
          type: Sequelize.DATE,
          allowNull: true,
          comment: 'When the run finished (success or failure); last_synced when status=completed',
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        details: {
          type: Sequelize.JSONB,
          allowNull: true,
          comment: 'Extra data e.g. recordCount, roles for astra_report',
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
      { schema, tableName: 'mv_refresh_runs' },
      ['report_key'],
      { name: 'idx_mv_refresh_runs_report_key' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'mv_refresh_runs' },
      ['report_key', 'status', 'is_ongoing'],
      { name: 'idx_mv_refresh_runs_report_status_ongoing' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'mv_refresh_runs' },
      ['started_at'],
      { name: 'idx_mv_refresh_runs_started_at' }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';

    await queryInterface.dropTable({ schema, tableName: 'mv_refresh_runs' });

    await queryInterface.sequelize.query(
      `DROP TYPE IF EXISTS "${schema}"."enum_mv_refresh_runs_trigger_type";`
    );
    await queryInterface.sequelize.query(
      `DROP TYPE IF EXISTS "${schema}"."enum_mv_refresh_runs_status";`
    );
  },
};
