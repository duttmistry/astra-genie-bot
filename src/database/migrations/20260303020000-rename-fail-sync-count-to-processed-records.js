'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.renameColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_fail_sync_count',
      'app_processed_records_count'
    );
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.renameColumn(
      { schema, tableName: 'gbq_app_s3_sync_logs' },
      'app_processed_records_count',
      'app_fail_sync_count'
    );
  },
};
