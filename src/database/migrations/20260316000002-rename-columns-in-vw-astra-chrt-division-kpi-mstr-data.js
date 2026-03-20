'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'LB_KPI_VALUE_TYPE',
      'lb_kpi_value_type'
    );
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'SOURCE',
      'source'
    );
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'LOAD_FLAG',
      'load_flag'
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'lb_kpi_value_type',
      'LB_KPI_VALUE_TYPE'
    );
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'source',
      'SOURCE'
    );
    await queryInterface.renameColumn(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      'load_flag',
      'LOAD_FLAG'
    );
  },
};
