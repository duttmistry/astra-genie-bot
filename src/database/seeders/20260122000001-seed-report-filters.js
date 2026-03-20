'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Available filters JSON array (stored as array directly)
    const availableFilters = [
      { filter_option_key: 'all', filter_option_title: 'All' },
      { filter_option_key: 'last_month', filter_option_title: 'Last Month' },
      { filter_option_key: 'current_month', filter_option_title: 'Current Month' },
      { filter_option_key: '2_months_ago', filter_option_title: '2 Months Ago' },
      { filter_option_key: '6_months_ago', filter_option_title: '6 Months Ago' },
      { filter_option_key: 'current_quarter', filter_option_title: 'Current Quarter' },
      { filter_option_key: 'last_quarter', filter_option_title: ':Last Quarter' },
    ];

    // Default filters JSON array (stored as array directly)
    const defaultFilters = [
      { filter_option_key: 'current_month', filter_option_title: 'Current Month' },
    ];

    // Convert to JSON strings (arrays directly, not wrapped in object)
    const availableFiltersJson = JSON.stringify(availableFilters);
    const defaultFiltersJson = JSON.stringify(defaultFilters);

    // Escape single quotes in JSON for SQL (needed for Sequelize.literal)
    const escapedAvailableFiltersJson = availableFiltersJson.replace(/'/g, "''");
    const escapedDefaultFiltersJson = defaultFiltersJson.replace(/'/g, "''");

    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'available_filters',
          value: Sequelize.literal(`'${escapedAvailableFiltersJson}'`),
          information: 'Available filter options for reports (month filters)',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'default_filters',
          value: Sequelize.literal(`'${escapedDefaultFiltersJson}'`),
          information: 'Default filter selections for reports (month filters)',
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
          [Sequelize.Op.in]: ['available_filters', 'default_filters'],
        },
      }
    );
  },
};

