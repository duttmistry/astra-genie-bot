'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add 'expired' status value to the enum
    await queryInterface.sequelize.query(`
      ALTER TYPE "gg_india_sfe"."enum_export_jobs_status" 
      ADD VALUE IF NOT EXISTS 'expired';
    `);
  },

  async down(queryInterface) {
    // Note: PostgreSQL doesn't support removing enum values easily
    // This would require recreating the enum and updating all rows
    // For safety, we'll leave the enum value in place
    // If you need to rollback, you'll need to manually update the enum
    console.log('Warning: Cannot easily remove enum values. Manual intervention required.');
  },
};

