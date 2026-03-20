'use strict';

/**
 * Seed site_settings for GBQ trigger cron:
 * - When gbq_jobs_control has a job_name (from config) with created_at=today, job_status=COMPLETED,
 *   only the mv_reports for that job_name are run (and only if not already completed today in mv_jobs_control).
 * - mv_gbq_trigger_job_config: JSON array of { job_name, mv_reports }. Only the crons for the matching job run.
 */
const DEFAULT_JOB_CONFIG = [
  {
    job_name: 'ASTRA_GENIE_UAT_ASTRA_REPORT',
    mv_reports: ['astra_report'],
  },
];

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const now = Sequelize.fn('NOW');

    await queryInterface.bulkInsert(
      { tableName: 'site_settings', schema },
      [
        {
          key: 'mv_gbq_trigger_cron_enabled',
          value: '0',
          information:
            'Enable 8-min cron: check gbq_jobs_control (job_name, today, COMPLETED) and run only MV crons mapped to that job if not run today (0=off, 1=on).',
          section: 'CRON',
          created_at: now,
          updated_at: now,
        },
        {
          key: 'mv_gbq_trigger_job_config',
          value: JSON.stringify(DEFAULT_JOB_CONFIG),
          information:
            'JSON array of { job_name, mv_reports }. When that job is completed today in gbq_jobs_control, only listed mv_reports run; skip if already run today in mv_jobs_control.',
          section: 'CRON',
          created_at: now,
          updated_at: now,
        },
        {
          key: 'mv_gbq_trigger_interval_minutes',
          value: '8',
          information:
            'Interval in minutes for the GBQ trigger cron (runs every N minutes to check gbq_jobs_control).',
          section: 'CRON',
          created_at: now,
          updated_at: now,
        },
      ],
      { ignoreDuplicates: true }
    );
    console.log('Seeded GBQ trigger MV cron site_settings', {
      mv_gbq_trigger_cron_enabled: '0',
      mv_gbq_trigger_interval_minutes: '8',
      mv_gbq_trigger_job_config_length: JSON.stringify(DEFAULT_JOB_CONFIG).length,
      cron_schedule: '*/1 * * * * (tick every 1 min; interval read from site_settings each tick)',
    });
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.bulkDelete(
      { tableName: 'site_settings', schema },
      {
        key: {
          [Sequelize.Op.in]: [
            'mv_gbq_trigger_cron_enabled',
            'mv_gbq_trigger_job_config',
            'mv_gbq_trigger_interval_minutes',
          ],
        },
      }
    );
  },
};
