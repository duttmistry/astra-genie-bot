'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.addColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_success_file_count',
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      }
    );
    await queryInterface.addColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_fail_file_count',
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_fail_file_count'
    );
    await queryInterface.removeColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_success_file_count'
    );
  },
};
