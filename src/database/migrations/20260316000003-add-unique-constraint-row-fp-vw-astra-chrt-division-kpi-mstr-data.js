'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addIndex(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      ['row_fp'],
      {
        unique: true,
        name: 'vw_astra_chrt_division_kpi_mstr_data_row_fp_unique',
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'vw_astra_chrt_division_kpi_mstr_data_row_fp_unique'
    );
  },
};
