'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    // Add filename column to cached_requests table
    await queryInterface.addColumn(
      { schema, tableName: 'cached_requests' },
      'filename',
      {
        type: Sequelize.TEXT,
        allowNull: true,
      }
    );

    // Add filename column to archived_requests table
    await queryInterface.addColumn(
      { schema, tableName: 'archived_requests' },
      'filename',
      {
        type: Sequelize.TEXT,
        allowNull: true,
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';

    // Remove filename column from cached_requests table
    await queryInterface.removeColumn(
      { schema, tableName: 'cached_requests' },
      'filename'
    );

    // Remove filename column from archived_requests table
    await queryInterface.removeColumn(
      { schema, tableName: 'archived_requests' },
      'filename'
    );
  },
};
