'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.addColumn({ schema, tableName: 'daily_call_detail_report' }, 'ROW_FP', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.removeColumn({ schema, tableName: 'daily_call_detail_report' }, 'ROW_FP');
  },
};
