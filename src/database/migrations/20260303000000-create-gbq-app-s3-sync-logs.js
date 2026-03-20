'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.createTable(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        process_name: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        status: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        total_record_count: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        file_count: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        file_name_prefix: {
          type: Sequelize.STRING(1024),
          allowNull: false,
        },
        file_type: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        gbq_start_date: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        gbq_end_date: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        app_started_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        app_ended_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        app_status: {
          type: Sequelize.STRING(50),
          allowNull: false,
          defaultValue: 'pending',
        },
        app_success_sync_count: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        app_fail_sync_count: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        app_fail_reason: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        total_count_before_sync: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        total_count_after_sync: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        mv_refresh_status: {
          type: Sequelize.STRING(50),
          allowNull: false,
          defaultValue: 'pending',
        },
        created_at: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'gbq_app_s3_sync_logs' });
  },
};
