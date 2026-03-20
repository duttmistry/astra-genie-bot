'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const filtersJson = JSON.stringify({
      month: [
        'all',
        'last_month',
        'current_month',
        '2_months_ago',
        '6_months_ago',
        'current_quarter',
        'last_quarter',
      ],
    });

    // Escape single quotes in JSON for SQL
    const escapedFiltersJson = filtersJson.replace(/'/g, "''");

    await queryInterface.bulkInsert(
      {
        tableName: 'report_master',
        schema: 'gg_india_sfe',
      },
      [
        {
          id: 1,
          title: 'Astra Report',
          key: 'astra_report',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 2,
          title: 'Daily Call Report',
          key: 'daily_call_report',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 3,
          title: 'Call & RCPA Report',
          key: 'call_and_rcpa_report',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 5,
          title: 'Sample and Promo',
          key: 'sample_and_promo',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 6,
          title: 'Brand Exposure',
          key: 'brand_exposure',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 7,
          title: 'Campaign Detail',
          key: 'campaign_detail',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 8,
          title: 'RCPA',
          key: 'rcpa',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 9,
          title: 'MTP Adherence',
          key: 'mtp_adherence',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 10,
          title: 'HCP Masters',
          key: 'hcp_masters',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
        },
        {
          id: 11,
          title: 'Chemist Masters',
          key: 'chemist_masters',
          filters: Sequelize.literal(`'${escapedFiltersJson}'::jsonb`),
          is_active: true,
          category_title: 'Vision Report',
          category_key: 'vision_report',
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
        tableName: 'report_master',
        schema: 'gg_india_sfe',
      },
      {
        id: {
          [Sequelize.Op.in]: [1, 2, 3, 5, 6, 7, 8, 9, 10, 11],
        },
      }
    );
  },
};
