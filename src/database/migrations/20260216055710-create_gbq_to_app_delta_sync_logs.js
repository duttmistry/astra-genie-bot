'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.createTable(
      { schema, tableName: 'gbq_to_app_delta_sync_logs' },
      {
        id: {
          type: Sequelize.INTEGER,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        report_key: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        total_insert_files: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        total_delete_files: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        total_insert_records: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        total_delete_records: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        upload_timestamp: {
          type: Sequelize.DATE,
          allowNull: false,
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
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
    await queryInterface.dropTable({ schema, tableName: 'gbq_to_app_delta_sync_logs' });
  },
};
