'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Expand day_of_week to support comma-separated values (e.g., "MONDAY,WEDNESDAY,FRIDAY")
    await queryInterface.changeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'day_of_week',
      {
        type: Sequelize.STRING(100),
        allowNull: true,
      }
    );

    // Change day_of_month from INTEGER to STRING to store option_key values
    await queryInterface.changeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'day_of_month',
      {
        type: Sequelize.STRING(100),
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    // Revert day_of_week back to original size
    await queryInterface.changeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'day_of_week',
      {
        type: Sequelize.STRING(20),
        allowNull: true,
      }
    );

    // Revert day_of_month back to INTEGER
    await queryInterface.changeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'day_of_month',
      {
        type: Sequelize.INTEGER,
        allowNull: true,
      }
    );
  },
};

