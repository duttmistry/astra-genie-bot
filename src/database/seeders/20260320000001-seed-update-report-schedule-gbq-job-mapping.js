'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const updatedMapping = {
      astra_report: 'ASTRA_REPORT',
      daily_call_report: 'DAILY_CALL_REPORT',
      call_and_rcpa_report: 'CALL_RCPA',
      sample_and_promo_report: 'SAMPLE_AND_PROMO',
      campaign_report: 'CAMPAIGN_REPORT',
      chemist_masters: 'CHEMIST_LIST',
      rcpa: 'RCPA',
      hcp_masters: 'TM_DOCTOR_LIST',
    };

    await queryInterface.bulkUpdate(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      {
        value: JSON.stringify(updatedMapping),
        updated_at: Sequelize.fn('NOW'),
      },
      {
        key: 'report_schedule_gbq_job_mapping',
      }
    );
  },

  async down(queryInterface, Sequelize) {
    const previousMapping = {
      astra_report: 'ASTRA_REPORT',
      daily_call_report: 'DAILY_CALL_REPORT',
      call_and_rcpa_report: 'CALL_RCPA',
      sample_and_promo_report: 'SAMPLE_AND_PROMO',
      campaign_report: 'CAMPAIGN_REPORT',
    };

    await queryInterface.bulkUpdate(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      {
        value: JSON.stringify(previousMapping),
        updated_at: Sequelize.fn('NOW'),
      },
      {
        key: 'report_schedule_gbq_job_mapping',
      }
    );
  },
};
