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
          key: 'max_report_records_limit',
          value: '1000000',
          information:
            'Maximum number of records allowed in a report export. If the report contains more than this limit, user is asked to apply filters. Value in digits (e.g. 1000000 for 10,00,000).',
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
        key: 'max_report_records_limit',
      }
    );
  },
};
