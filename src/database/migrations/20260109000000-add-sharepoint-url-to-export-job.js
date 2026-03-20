'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Use raw SQL to ensure schema is correctly specified
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" ADD COLUMN "sharepoint_url" VARCHAR(255);`
    );
  },

  async down(queryInterface) {
    // Use raw SQL to ensure schema is correctly specified
    await queryInterface.sequelize.query(
      `ALTER TABLE "gg_india_sfe"."export_jobs" DROP COLUMN IF EXISTS "sharepoint_url";`
    );
  },
};


