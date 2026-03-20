'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'report_schedule_require_fresh_data',
          value: '1',
          information:
            "When 1, report schedule cron runs only if today's daily call import has completed (ImportDailyCallDetailJobLogsUsingWorker). When 0, no freshness gate (default).",
          section: 'REPORT_SCHEDULER',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
      ],
      {
        ignoreDuplicates: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      {
        key: 'report_schedule_require_fresh_data',
      }
    );
  },
};
