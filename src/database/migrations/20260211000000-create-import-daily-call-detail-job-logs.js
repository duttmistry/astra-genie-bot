'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'import_daily_call_detail_job_logs' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        started_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        ended_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'running',
        },
        total_records_inserted: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        files_processed: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        total_files: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        batch_size: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        truncate_before_load: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        sync_to_daily_call_report_gbq_sync: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        request_id: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'import_daily_call_detail_job_logs' },
      ['started_at'],
      { name: 'idx_import_daily_call_job_logs_started_at' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'import_daily_call_detail_job_logs' },
      ['status'],
      { name: 'idx_import_daily_call_job_logs_status' }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'import_daily_call_detail_job_logs',
    });
  },
};
