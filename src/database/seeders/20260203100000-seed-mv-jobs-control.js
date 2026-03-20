'use strict';

const { Op } = require('sequelize');

/** Seed mv_jobs_control with one row per report (astra_report, sample_and_promo, daily_call_report, call_and_rcpa_report). */

module.exports = {
  async up(queryInterface, Sequelize) {
    const jobs = [
      {
        report_key: 'astra_report',
        cron_name: 'refresh-astra-report-mv',
        schedule_expression:
          process.env.ASTRA_REPORT_MV_CRON_TIME ||
          process.env.astra_report_mv_cron_time ||
          '0 0 * * *',
        status: 'SCHEDULED',
        is_active: true,
      },
      {
        report_key: 'sample_and_promo',
        cron_name: 'refresh-sample-and-promo-report-mv',
        schedule_expression:
          process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_TIME ||
          process.env.sample_and_promo_report_mv_cron_time ||
          '0 0 * * *',
        status: 'SCHEDULED',
        is_active: true,
      },
      {
        report_key: 'daily_call_report',
        cron_name: 'refresh-daily-call-detail-report-mv',
        schedule_expression:
          process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_TIME ||
          process.env.daily_call_detail_report_mv_cron_time ||
          '0 0 * * *',
        status: 'SCHEDULED',
        is_active: true,
      },
      {
        report_key: 'call_and_rcpa_report',
        cron_name: 'refresh-call-and-rcpa-status-report-mv',
        schedule_expression:
          process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME ||
          process.env.call_and_rcpa_status_report_mv_cron_time ||
          '0 0 * * *',
        status: 'SCHEDULED',
        is_active: true,
      },
    ];

    for (const row of jobs) {
      await queryInterface.sequelize.query(
        `
        INSERT INTO "gg_india_sfe"."mv_jobs_control"
          (report_key, cron_name, schedule_expression, status, is_active)
        VALUES (
          :report_key,
          :cron_name,
          :schedule_expression,
          :status,
          :is_active
        )
        ON CONFLICT (report_key) DO NOTHING
        `,
        { replacements: row }
      );
    }
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    const { validateIdentifier } = await import('../../utils/validation.util.js');
    validateIdentifier(schema, 'schema');

    await queryInterface.bulkDelete(
      { tableName: 'mv_jobs_control', schema },
      {
        report_key: {
          [Op.in]: [
            'astra_report',
            'sample_and_promo',
            'daily_call_report',
            'call_and_rcpa_report',
          ],
        },
      }
    );
  },
};
