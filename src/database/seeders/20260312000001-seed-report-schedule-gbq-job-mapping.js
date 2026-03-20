'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const defaultMapping = {
      astra_report: 'ASTRA_REPORT',
      daily_call_report: 'DAILY_CALL_REPORT',
      call_and_rcpa_report: 'CALL_RCPA',
      sample_and_promo_report: 'SAMPLE_AND_PROMO',
      campaign_report: 'CAMPAIGN_REPORT',
    };

    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'report_schedule_gbq_job_mapping',
          value: JSON.stringify(defaultMapping),
          information:
            'JSON mapping: report_key -> gbq_jobs_control.job_name. Used when report_schedule_require_fresh_data=1 to gate each report schedule on its GBQ job being COMPLETED today.',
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
        key: 'report_schedule_gbq_job_mapping',
      }
    );
  },
};
