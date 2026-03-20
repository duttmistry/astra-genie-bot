'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
  // Rename column
  await queryInterface.renameColumn(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    'report_id',
    'report_key'
  );

  // Drop old constraint
  await queryInterface.removeConstraint(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    'default_filters_user_report_unique'
  );

  // Add new constraint with updated column name
  await queryInterface.addConstraint(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    {
      fields: ['user_email', 'report_key'],
      type: 'unique',
      name: 'default_filters_user_report_key_unique'
    }
  );
  },

  async down (queryInterface, Sequelize) {
   // Revert constraint
   await queryInterface.removeConstraint(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    'default_filters_user_report_key_unique'
  );

  // Rename column back
  await queryInterface.renameColumn(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    'report_key',
    'report_id'
  );

  // Restore old constraint
  await queryInterface.addConstraint(
    { schema: 'gg_india_sfe', tableName: 'default_filters' },
    {
      fields: ['user_email', 'report_id'],
      type: 'unique',
      name: 'default_filters_user_report_unique'
    }
  );
  }
};
