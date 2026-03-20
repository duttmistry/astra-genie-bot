'use strict';

/**
 * Migration: Replace the plain row_fp index on campaign_report_s3 with a UNIQUE index
 * so that ON CONFLICT (row_fp) upserts work correctly.
 */
module.exports = {
  async up(queryInterface) {
    // Drop the plain (non-unique) index created by the original migration
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_campaign_report_s3_row_fp;
      `,
      { transaction: null }
    );

    // Create the unique index required for ON CONFLICT upserts
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_campaign_report_s3_row_fp
      ON gg_india_sfe.campaign_report_s3 (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_campaign_report_s3_row_fp;
      `,
      { transaction: null }
    );

    // Restore the original plain index
    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_campaign_report_s3_row_fp
      ON gg_india_sfe.campaign_report_s3 (row_fp);
      `,
      { transaction: null }
    );
  },
};
