'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const requiredReportKeys = ['sample_and_promo', 'campaign_detail', 'chemist_masters', 'rcpa'];
    const existingReports = await queryInterface.sequelize.query(
      `SELECT key FROM "gg_india_sfe"."report_master" WHERE key IN (:reportKeys)`,
      {
        replacements: { reportKeys: requiredReportKeys },
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const existingKeys = Array.isArray(existingReports) ? existingReports.map((r) => r.key) : [];
    const missingKeys = requiredReportKeys.filter((key) => !existingKeys.includes(key));

    if (missingKeys.length > 0) {
      throw new Error(
        `Cannot seed user_group_report_mapping: Required report_master records not found for keys: ${missingKeys.join(', ')}. Please run the report_master seeder first.`
      );
    }

    const groups = ['ADMIN', 'RSM', 'SM', 'ASM', 'PSR'];
    const rows = [];

    for (const reportKey of requiredReportKeys) {
      for (const groupName of groups) {
        rows.push({
          group_name: groupName,
          report_key: reportKey,
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        });
      }
    }

    await queryInterface.bulkInsert(
      {
        tableName: 'user_group_report_mapping',
        schema: 'gg_india_sfe',
      },
      rows,
      { ignoreDuplicates: true }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      {
        tableName: 'user_group_report_mapping',
        schema: 'gg_india_sfe',
      },
      {
        report_key: {
          [Sequelize.Op.in]: ['sample_and_promo', 'campaign_detail', 'chemist_masters', 'rcpa'],
        },
        group_name: {
          [Sequelize.Op.in]: ['ADMIN', 'RSM', 'SM', 'ASM', 'PSR'],
        },
      }
    );
  },
};
