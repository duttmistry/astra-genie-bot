'use strict';

/**
 * Seed site_settings for Report Schedule Cron enable/disable (section REPORT_SCHEDULER).
 * report_schedule_cron_enabled: '1' = cron runs every minute to process due schedules; '0' = cron disabled.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const now = Sequelize.fn('NOW');

    await queryInterface.bulkInsert(
      { tableName: 'site_settings', schema },
      [
        {
          key: 'report_schedule_cron_enabled',
          value: '1',
          information:
            'Enable report schedule cron (process-report-schedules). When 1, cron runs every minute and processes due report schedules; when 0, cron is disabled. Section: REPORT_SCHEDULER.',
          section: 'REPORT_SCHEDULER',
          created_at: now,
          updated_at: now,
        },
      ],
      { ignoreDuplicates: true }
    );
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.bulkDelete(
      { tableName: 'site_settings', schema },
      { key: 'report_schedule_cron_enabled' }
    );
  },
};
