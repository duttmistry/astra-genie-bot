'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add pending_report column to export_jobs table
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" ADD COLUMN "pending_report" BOOLEAN DEFAULT FALSE;`
    );
  },

  async down(queryInterface, Sequelize) {
    // Remove the pending_report column
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" DROP COLUMN IF EXISTS "pending_report";`
    );
  },
};
