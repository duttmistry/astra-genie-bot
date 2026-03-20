'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add new status values to the enum
    // PostgreSQL requires dropping and recreating the enum, or using ALTER TYPE
    await queryInterface.sequelize.query(`
      ALTER TYPE "gg_india_sfe"."enum_export_jobs_status" 
      ADD VALUE IF NOT EXISTS 'processing';
    `);

    await queryInterface.sequelize.query(`
      ALTER TYPE "gg_india_sfe"."enum_export_jobs_status" 
      ADD VALUE IF NOT EXISTS 'generating_file';
    `);
  },

  async down(queryInterface) {
    // Note: PostgreSQL doesn't support removing enum values easily
    // This would require recreating the enum and updating all rows
    // For safety, we'll leave the enum values in place
    // If you need to rollback, you'll need to manually update the enum
    console.log('Warning: Cannot easily remove enum values. Manual intervention required.');
  },
};





