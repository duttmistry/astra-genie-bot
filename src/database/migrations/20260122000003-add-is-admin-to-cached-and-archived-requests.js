'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    // Add is_admin column to cached_requests table
    await queryInterface.addColumn(
      { schema, tableName: 'cached_requests' },
      'is_admin',
      {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      }
    );

    // Add is_admin column to archived_requests table
    await queryInterface.addColumn(
      { schema, tableName: 'archived_requests' },
      'is_admin',
      {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      }
    );

    // Add composite index on cached_requests for better query performance
    // This index helps with lookups: report_key + is_admin + filters (and optionally user_email for non-admin)
    await queryInterface.addIndex(
      { schema, tableName: 'cached_requests' },
      ['report_key', 'is_admin'],
      {
        name: 'idx_cached_requests_report_key_is_admin',
      }
    );

    // Add composite index on archived_requests for consistency
    await queryInterface.addIndex(
      { schema, tableName: 'archived_requests' },
      ['report_key', 'is_admin'],
      {
        name: 'idx_archived_requests_report_key_is_admin',
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';

    // Remove indexes first
    await queryInterface.removeIndex(
      { schema, tableName: 'cached_requests' },
      'idx_cached_requests_report_key_is_admin'
    );

    await queryInterface.removeIndex(
      { schema, tableName: 'archived_requests' },
      'idx_archived_requests_report_key_is_admin'
    );

    // Remove is_admin column from cached_requests
    await queryInterface.removeColumn(
      { schema, tableName: 'cached_requests' },
      'is_admin'
    );

    // Remove is_admin column from archived_requests
    await queryInterface.removeColumn(
      { schema, tableName: 'archived_requests' },
      'is_admin'
    );
  },
};

