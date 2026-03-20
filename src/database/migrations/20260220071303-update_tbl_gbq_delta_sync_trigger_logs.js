'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'insert_status',
      {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
      }
    );
    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'delete_status',
      {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
      }
    );
    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'is_full_load',
      {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'insert_status'
    );
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'delete_status'
    );
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'is_full_load'
    );
  },
};
