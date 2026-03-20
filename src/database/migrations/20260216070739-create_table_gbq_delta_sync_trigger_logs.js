'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.createTable(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      {
        id: {
          type: Sequelize.INTEGER,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        report_key: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        uploaded_timestamp: {
          type: Sequelize.DATE,
          allowNull: false,
        },
        gbq_app_sync_log_ref_id: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
        },
        total_insert_files_processed: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        total_delete_files_processed: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        insert_process_error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        delete_process_error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        total_inserted_records: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        total_deleted_records: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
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

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'gbq_delta_sync_trigger_logs' });
  },
};
