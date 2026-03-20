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
          key: 'admin_cache_seed_enabled',
          value: '0',
          information:
            'Enable/disable admin cache seeding after materialized view refresh (1=enabled, 0=disabled)',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'admin_cache_admin_email',
          value: '',
          information:
            'Admin email used for seeding cached_requests entries (must resolve to a valid ADMIN user)',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'admin_cache_seed_filters_override',
          value: null,
          information:
            'Optional JSON array override for filters used during admin cache seed; falls back to available_filters when null',
          section: 'Reports',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'admin_cache_seed_reports_override',
          value: null,
          information:
            'Optional JSON array override for report_keys seeded for admin cache; falls back to ADMIN mappings when null',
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
          [Sequelize.Op.in]: [
            'admin_cache_seed_enabled',
            'admin_cache_admin_email',
            'admin_cache_seed_filters_override',
            'admin_cache_seed_reports_override',
          ],
        },
      }
    );
  },
};



