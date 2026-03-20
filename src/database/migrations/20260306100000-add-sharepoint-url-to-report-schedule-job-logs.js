'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."report_schedule_job_logs"
        ADD COLUMN IF NOT EXISTS "sharepoint_url" VARCHAR(255),
        ADD COLUMN IF NOT EXISTS "file_path" VARCHAR(512),
        ADD COLUMN IF NOT EXISTS "file_name" VARCHAR(255);
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."report_schedule_job_logs"
        DROP COLUMN IF EXISTS "sharepoint_url",
        DROP COLUMN IF EXISTS "file_path",
        DROP COLUMN IF EXISTS "file_name";
    `);
  },
};
