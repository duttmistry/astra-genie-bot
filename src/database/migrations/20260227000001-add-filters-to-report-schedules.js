'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add filters column as JSONB to report_schedules table
    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'filters',
      {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: null,
        comment:
          'Filters object to apply when executing scheduled report (month, sm, rsm, asm, tm, cluster, division, vh, dh, nsm)',
      }
    );
  },

  async down(queryInterface) {
    // Remove filters column
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'filters'
    );
  },
};
