'use strict';

/**
 * Migration: Replace plain row_fp indexes on astra_report_s3, call_and_rcpa_status_report_s3,
 * daily_call_detail_report_s3, sample_and_promo_report_s3, and chemist_masters_s3
 * with UNIQUE indexes so that ON CONFLICT (row_fp) upserts work correctly.
 */
module.exports = {
  async up(queryInterface) {
    // Drop plain (non-unique) indexes
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_astra_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_call_and_rcpa_status_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_call_and_daily_call_detail_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_sample_and_promo_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_chemist_masters_s3_row_fp;
      `,
      { transaction: null }
    );

    // Create unique indexes required for ON CONFLICT upserts
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_astra_report_s3_row_fp
      ON gg_india_sfe.astra_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_call_and_rcpa_status_report_s3_row_fp
      ON gg_india_sfe.call_and_rcpa_status_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_call_and_daily_call_detail_report_s3_row_fp
      ON gg_india_sfe.daily_call_detail_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_sample_and_promo_report_s3_row_fp
      ON gg_india_sfe.sample_and_promo_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_chemist_masters_s3_row_fp
      ON gg_india_sfe.chemist_masters_s3 (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_astra_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_call_and_rcpa_status_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_daily_call_detail_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_sample_and_promo_report_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_chemist_masters_s3_row_fp;
      `,
      { transaction: null }
    );

    // Restore original plain indexes
    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_astra_report_s3_row_fp
      ON gg_india_sfe.astra_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_call_and_rcpa_status_report_s3_row_fp
      ON gg_india_sfe.call_and_rcpa_status_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_call_and_daily_call_detail_report_s3_row_fp
      ON gg_india_sfe.daily_call_detail_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sample_and_promo_report_s3_row_fp
      ON gg_india_sfe.sample_and_promo_report_s3 (row_fp);
      `,
      { transaction: null }
    );

    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_chemist_masters_s3_row_fp
      ON gg_india_sfe.chemist_masters_s3 (row_fp);
      `,
      { transaction: null }
    );
  },
};

