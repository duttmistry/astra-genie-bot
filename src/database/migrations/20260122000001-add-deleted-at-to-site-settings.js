'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add deleted_at column to site_settings table for soft deletes (paranoid mode)
    // This column is required because the SiteSettings model has paranoid: true
    await queryInterface.addColumn(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      'deleted_at',
      {
        type: Sequelize.DATE,
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    // Remove deleted_at column
    await queryInterface.removeColumn(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      'deleted_at'
    );
  },
};

