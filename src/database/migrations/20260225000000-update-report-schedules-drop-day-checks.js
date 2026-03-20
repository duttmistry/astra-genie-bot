'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Drop existing check constraints on day_of_week and day_of_month
    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
      DROP CONSTRAINT IF EXISTS report_schedules_day_of_week_check;
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
      DROP CONSTRAINT IF EXISTS report_schedules_day_of_month_check;
    `);
  },

  async down(queryInterface, Sequelize) {
    // Restore original constraints (as defined in initial create-report-schedules migration)
    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
        ADD CONSTRAINT report_schedules_day_of_week_check
        CHECK (day_of_week IS NULL OR day_of_week IN (
          'MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'
        ));
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
        ADD CONSTRAINT report_schedules_day_of_month_check
        CHECK (day_of_month IS NULL OR (day_of_month BETWEEN 1 AND 31));
    `);
  },
};

