'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // add column if it doesn't exist (Sequelize doesn't have IF NOT EXISTS)
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."export_jobs"
      ADD COLUMN IF NOT EXISTS "is_report_schedule" BOOLEAN NOT NULL DEFAULT false
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."export_jobs"
      DROP COLUMN IF EXISTS "is_report_schedule"
    `);
  },
};
