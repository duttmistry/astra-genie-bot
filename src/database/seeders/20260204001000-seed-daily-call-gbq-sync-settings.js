'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema,
      },
      [
        {
          key: 'daily_call_gbq_project_id',
          value: 'gg-india-sfe-dev',
          information: 'Google BigQuery project ID for Daily Call Detail GBQ sync',
          section: 'GBQ_SYNC',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_gbq_dataset_id',
          value: 'TEST_BACKUP',
          information: 'Google BigQuery dataset ID for Daily Call Detail GBQ sync',
          section: 'GBQ_SYNC',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_gbq_table_id',
          value: 'GGI_DAILY_CALL_DETAIL_ASTRA_GENIE',
          information: 'Google BigQuery table ID for Daily Call Detail (ASTRA GENIE)',
          section: 'GBQ_SYNC',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_gbq_batch_size',
          value: '5000',
          information: 'Batch size for pulling Daily Call Detail rows from GBQ (LIMIT/OFFSET)',
          section: 'GBQ_SYNC',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'daily_call_gbq_service_account_json',
          value: '',
          information: 'Service account JSON for Google BigQuery access',
          section: 'GBQ_SYNC',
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
    const schema = 'gg_india_sfe';
    await queryInterface.bulkDelete(
      { tableName: 'site_settings', schema },
      {
        key: {
          [Sequelize.Op.in]: [
            'daily_call_gbq_project_id',
            'daily_call_gbq_dataset_id',
            'daily_call_gbq_table_id',
            'daily_call_gbq_batch_size',
          ],
        },
      }
    );
  },
};
