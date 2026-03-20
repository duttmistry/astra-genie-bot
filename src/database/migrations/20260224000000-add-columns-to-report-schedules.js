'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'delivery_type',
      {
        type: Sequelize.STRING(100),
        allowNull: true,
      }
    );

    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'deleted_at',
      {
        type: Sequelize.DATE,
        allowNull: true,
      }
    );

    // Add index for soft delete queries
    await queryInterface.addIndex(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      ['user_email', 'deleted_at'],
      { name: 'idx_report_schedules_user_email_deleted_at' }
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'idx_report_schedules_user_email_deleted_at'
    );

    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'deleted_at'
    );

    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      'delivery_type'
    );
  },
};
