'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Change DOCTOR_TAGGING column from VARCHAR(255) to TEXT
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."daily_call_detail_report" 
      ALTER COLUMN "DOCTOR_TAGGING" TYPE TEXT;
    `);

    // Add comment to column
    await queryInterface.sequelize.query(`
      COMMENT ON COLUMN "gg_india_sfe"."daily_call_detail_report"."DOCTOR_TAGGING" IS 'Doctor tagging information - changed to TEXT to support longer values';
    `);
  },

  async down(queryInterface, Sequelize) {
    // Revert back to VARCHAR(255)
    await queryInterface.sequelize.query(`
      ALTER TABLE "gg_india_sfe"."daily_call_detail_report" 
      ALTER COLUMN "DOCTOR_TAGGING" TYPE VARCHAR(255);
    `);

    // Remove comment
    await queryInterface.sequelize.query(`
      COMMENT ON COLUMN "gg_india_sfe"."daily_call_detail_report"."DOCTOR_TAGGING" IS NULL;
    `);
  },
};

