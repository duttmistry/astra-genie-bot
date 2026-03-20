'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'view_refreshed',
      {
        type: Sequelize.STRING,
        defaultValue: 'PENDING',
        allowNull: false,
      }
    );

    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'total_records_to_insert',
      {
        type: Sequelize.BIGINT,
        defaultValue: 0,
        allowNull: false,
      }
    );

    await queryInterface.addColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'total_records_to_delete',
      {
        type: Sequelize.BIGINT,
        defaultValue: 0,
        allowNull: false,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'view_refreshed'
    );
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'total_records_to_insert'
    );
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'total_records_to_delete'
    );
  },
};
