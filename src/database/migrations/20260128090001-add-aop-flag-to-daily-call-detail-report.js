'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      { tableName: 'daily_call_detail_report', schema: 'gg_india_sfe' },
      'AOP_FLAG',
      {
        type: Sequelize.STRING(255),
        allowNull: true,
      }
    );
  },

  async down(queryInterface, _Sequelize) {
    await queryInterface.removeColumn(
      { tableName: 'daily_call_detail_report', schema: 'gg_india_sfe' },
      'AOP_FLAG'
    );
  },
};

