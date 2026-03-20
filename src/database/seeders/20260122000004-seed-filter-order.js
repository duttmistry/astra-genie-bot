'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const filterOrder = ['month', 'cluster', 'division', 'sm', 'rsm', 'asm', 'tm'];
    const filterOrderJson = JSON.stringify(filterOrder);
    const escapedFilterOrderJson = filterOrderJson.replace(/'/g, "''");

    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'filter_order',
          value: Sequelize.literal(`'${escapedFilterOrderJson}'`),
          information:
            'Order of filter keys for available_filters display. JSON array, e.g. ["month","cluster","division","sm","rsm","asm","tm"]',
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
        key: 'filter_order',
      }
    );
  },
};
