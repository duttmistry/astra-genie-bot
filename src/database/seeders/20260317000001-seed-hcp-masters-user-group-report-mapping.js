'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const requiredReportKeys = ['hcp_masters'];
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

    await queryInterface.bulkInsert(
      {
        tableName: 'user_group_report_mapping',
        schema: 'gg_india_sfe',
      },
      [
        {
          group_name: 'ADMIN',
          report_key: 'hcp_masters',
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        },
        {
          group_name: 'RSM',
          report_key: 'hcp_masters',
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        },
        {
          group_name: 'SM',
          report_key: 'hcp_masters',
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        },
        {
          group_name: 'ASM',
          report_key: 'hcp_masters',
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        },
        {
          group_name: 'PSR',
          report_key: 'hcp_masters',
          is_active: true,
          created_at: Sequelize.literal('NOW()'),
          updated_at: Sequelize.literal('NOW()'),
        },
      ],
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
        report_key: 'hcp_masters',
        group_name: {
          [Sequelize.Op.in]: ['ADMIN', 'RSM', 'SM', 'ASM', 'PSR'],
        },
      }
    );
  },
};

