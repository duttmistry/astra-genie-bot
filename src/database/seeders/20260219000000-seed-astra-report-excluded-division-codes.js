'use strict';

/** Default division codes excluded from Astra Report MVs (7786, 77, 86). Comma-separated. */
const DEFAULT_EXCLUDED_DIVISION_CODES = '7786,77,86';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'astra_report_excluded_division_codes',
          value: DEFAULT_EXCLUDED_DIVISION_CODES,
          information:
            'Comma-separated division codes excluded from Astra Report materialized views and KPI queries. Example: 7786,77,86',
          section: 'Astra Report',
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
        key: 'astra_report_excluded_division_codes',
      }
    );
  },
};
