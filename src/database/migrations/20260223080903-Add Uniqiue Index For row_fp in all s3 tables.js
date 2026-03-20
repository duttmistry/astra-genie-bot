'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_astra_report_s3_row_fp
      ON gg_india_sfe.astra_report_s3 (row_fp);
      `,
      { transaction: null } // 🚨 required
    );
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE  INDEX CONCURRENTLY IF NOT EXISTS idx_unique_call_and_rcpa_status_report_s3_row_fp
      ON gg_india_sfe.call_and_rcpa_status_report_s3 (row_fp);
      `,
      { transaction: null } // 🚨 required
    );
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_call_and_daily_call_detail_report_s3_row_fp
      ON gg_india_sfe.daily_call_detail_report_s3 (row_fp);
      `,
      { transaction: null } // 🚨 required
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_astra_report_s3_row_fp;
      `,
      { transaction: null } // 🚨 required
    );
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_call_and_rcpa_status_report_s3_row_fp;
      `,
      { transaction: null } // 🚨 required
    );
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_call_and_daily_call_detail_report_s3_row_fp;
      `,
      { transaction: null } // 🚨 required
    );
  },
};
