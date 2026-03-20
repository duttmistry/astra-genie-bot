'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.renameColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'uploaded_timestamp',
      'upload_timestamp'
    );
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.renameColumn(
      { schema, tableName: 'gbq_delta_sync_trigger_logs' },
      'upload_timestamp',
      'uploaded_timestamp'
    );
  },
};
