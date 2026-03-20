'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Verify required report_master records exist before inserting mappings
    const requiredReportKeys = ['astra_report', 'daily_call_report', 'call_and_rcpa_report'];
    // With QueryTypes.SELECT, sequelize.query returns an array of rows directly (not [rows, metadata])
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
          id: 1,
          group_name: 'ADMIN',
          report_key: 'astra_report',
          is_active: true,
        },
        {
          id: 2,
          group_name: 'ADMIN',
          report_key: 'daily_call_report',
          is_active: true,
        },
        {
          id: 3,
          group_name: 'ADMIN',
          report_key: 'call_and_rcpa_report',
          is_active: true,
        },
        {
          id: 4,
          group_name: 'PSR',
          report_key: 'astra_report',
          is_active: true,
        },
        {
          id: 5,
          group_name: 'ASM',
          report_key: 'daily_call_report',
          is_active: true,
        },
        {
          id: 6,
          group_name: 'SM',
          report_key: 'astra_report',
          is_active: true,
        },
        {
          id: 7,
          group_name: 'SM',
          report_key: 'daily_call_report',
          is_active: true,
        },
        {
          id: 8,
          group_name: 'SM',
          report_key: 'call_and_rcpa_report',
          is_active: true,
        },
        {
          id: 9,
          group_name: 'RSM',
          report_key: 'astra_report',
          is_active: true,
        },
        {
          id: 10,
          group_name: 'RSM',
          report_key: 'daily_call_report',
          is_active: true,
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
        tableName: 'user_group_report_mapping',
        schema: 'gg_india_sfe',
      },
      {
        id: {
          [Sequelize.Op.in]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        },
      }
    );
  },
};

