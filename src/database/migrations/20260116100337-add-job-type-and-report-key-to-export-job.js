'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Use raw SQL to ensure schema is correctly specified
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" ADD COLUMN "job_type" VARCHAR(255);`
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" ADD COLUMN "report_key" VARCHAR(255);`
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" ADD COLUMN "is_data_available" BOOLEAN DEFAULT FALSE;`
    );
  },

  async down(queryInterface) {
    // Use raw SQL to ensure schema is correctly specified
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" DROP COLUMN IF EXISTS "job_type";`
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" DROP COLUMN IF EXISTS "report_key";`
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" DROP COLUMN IF EXISTS "is_data_available";`
    );
  },
};
