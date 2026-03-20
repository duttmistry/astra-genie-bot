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
          key: 'mv_refresh_email_recipients',
          value: '',
          information: 'Comma-separated email recipients for materialized view refresh notifications',
          section: 'Email Configuration',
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
      {
        tableName: 'site_settings',
        schema,
      },
      {
        key: 'mv_refresh_email_recipients',
      }
    );
  },
};
