'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'slow_report_expiry_minutes',
          value: '15',
          information: 'Slow path report generation expiry timeout in minutes',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'slow_report_expiry_cron_enabled',
          value: '1',
          information: 'Enable/disable slow report expiry cron job (1=enabled, 0=disabled)',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'slow_report_expiry_cron_frequency_minutes',
          value: '20',
          information: 'Frequency of slow report expiry cron job in minutes',
          section: 'Reports',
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
        key: {
          [Sequelize.Op.in]: [
            'slow_report_expiry_minutes',
            'slow_report_expiry_cron_enabled',
            'slow_report_expiry_cron_frequency_minutes',
          ],
        },
      }
    );
  },
};

