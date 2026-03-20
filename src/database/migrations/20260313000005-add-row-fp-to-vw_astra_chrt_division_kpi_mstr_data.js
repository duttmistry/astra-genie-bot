'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'vw_astra_chrt_division_kpi_mstr_data';

    await queryInterface.addColumn({ schema, tableName }, 'row_fp', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'vw_astra_chrt_division_kpi_mstr_data';

    await queryInterface.removeColumn({ schema, tableName }, 'row_fp');
  },
};
