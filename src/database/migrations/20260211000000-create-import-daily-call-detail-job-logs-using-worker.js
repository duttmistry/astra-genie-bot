'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'import_daily_call_detail_job_logs_using_worker' },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
        },
        request_id: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        status: {
          type: Sequelize.ENUM('processing', 'completed', 'failed'),
          allowNull: false,
          defaultValue: 'processing',
        },
        job_started_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        job_ended_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        total_records_inserted: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        files_processed: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        total_files_count: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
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
        s3_prefix: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        use_worker_pool: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        max_concurrency: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        use_admin_workers: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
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
      },
      {
        schema,
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'import_daily_call_detail_job_logs_using_worker' },
      ['job_started_at'],
      { name: 'idx_import_job_logs_job_started_at' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'import_daily_call_detail_job_logs_using_worker' },
      ['status'],
      { name: 'idx_import_job_logs_status' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'import_daily_call_detail_job_logs_using_worker' },
      ['request_id'],
      { name: 'idx_import_job_logs_request_id' }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';

    await queryInterface.dropTable({
      schema,
      tableName: 'import_daily_call_detail_job_logs_using_worker',
    });

    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "gg_india_sfe"."enum_import_daily_call_detail_job_logs_using_worker_status";'
    );
  },
};
