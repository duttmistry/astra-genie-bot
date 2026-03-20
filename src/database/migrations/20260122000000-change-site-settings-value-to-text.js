'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Change value column from VARCHAR(255) to TEXT to support long JSON strings
    await queryInterface.changeColumn(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      'value',
      {
        type: Sequelize.TEXT,
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    // Revert back to VARCHAR(255) - note: this may truncate data if values are longer than 255 chars
    await queryInterface.changeColumn(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      'value',
      {
        type: Sequelize.STRING(255),
        allowNull: true,
      }
    );
  },
};

