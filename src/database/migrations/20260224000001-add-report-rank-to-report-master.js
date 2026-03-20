'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'report_rank',
      {
        type: Sequelize.INTEGER,
        allowNull: true,
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'report_rank'
    );
  },
};
