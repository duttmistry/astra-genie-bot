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
          key: 'pending_report_requests_expiry_window',
          value: '7',
          information: 'Pending reports Expiry Window (Days)',
          section: 'Pending Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'astra_report_mv_cron_time',
          value: '25 11 * * *',
          information: 'Cron time (cron expression) for Astra Report MV refresh',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'sample_and_promo_report_mv_cron_time',
          value: '0 0 * * *',
          information: 'Cron time (cron expression) for Sample and Promo Report MV refresh',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_detail_report_mv_cron_time',
          value: '0 0 * * *',
          information: 'Cron time (cron expression) for Daily Call Detail Report MV refresh',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'call_and_rcpa_status_report_mv_cron_time',
          value: '0 0 * * *',
          information: 'Cron time (cron expression) for Call and RCPA Status Report MV refresh',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'astra_report_mv_cron_enabled',
          value: '0',
          information: 'Enable/disable Astra Report MV cron (0 = off, 1 = on)',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'sample_and_promo_report_mv_cron_enabled',
          value: '0',
          information: 'Enable/disable Sample and Promo Report MV cron (0 = off, 1 = on)',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_detail_report_mv_cron_enabled',
          value: '0',
          information: 'Enable/disable Daily Call Detail Report MV cron (0 = off, 1 = on)',
          section: 'CRON',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'call_and_rcpa_status_report_mv_cron_enabled',
          value: '0',
          information: 'Enable/disable Call and RCPA Status Report MV cron (0 = off, 1 = on)',
          section: 'CRON',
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
            'pending_report_requests_expiry_window',
            'astra_report_mv_cron_time',
            'sample_and_promo_report_mv_cron_time',
            'daily_call_detail_report_mv_cron_time',
            'call_and_rcpa_status_report_mv_cron_time',
            'astra_report_mv_cron_enabled',
            'sample_and_promo_report_mv_cron_enabled',
            'daily_call_detail_report_mv_cron_enabled',
            'call_and_rcpa_status_report_mv_cron_enabled',
          ],
        },
      }
    );
  },
};

