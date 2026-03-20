'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    // cached_requests
    await queryInterface.createTable(
      { schema, tableName: 'cached_requests' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        user_email: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        report_key: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        filters: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        // Store full timestamp (date + time) of when the request was made
        request_date: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        sharepoint_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'cached_requests' },
      ['report_key'],
      {
        name: 'idx_cached_requests_report_key',
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'cached_requests' },
      ['report_key', 'user_email'],
      {
        name: 'idx_cached_requests_report_key_user_email',
      }
    );

    // Optional GIN index on filters for JSONB equality/containment queries
    await queryInterface.sequelize.query(
      `
      CREATE INDEX IF NOT EXISTS idx_cached_requests_filters_gin
      ON "${schema}"."cached_requests"
      USING GIN ("filters");
    `
    );

    // archived_requests (identical structure)
    await queryInterface.createTable(
      { schema, tableName: 'archived_requests' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        user_email: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        report_key: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        filters: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        // Store full timestamp (date + time) of when the original request was made
        request_date: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        sharepoint_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'archived_requests' },
      ['report_key'],
      {
        name: 'idx_archived_requests_report_key',
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'archived_requests' },
      ['report_key', 'user_email'],
      {
        name: 'idx_archived_requests_report_key_user_email',
      }
    );

    await queryInterface.sequelize.query(
      `
      CREATE INDEX IF NOT EXISTS idx_archived_requests_filters_gin
      ON "${schema}"."archived_requests"
      USING GIN ("filters");
    `
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';

    await queryInterface.dropTable({ schema, tableName: 'archived_requests' });
    await queryInterface.dropTable({ schema, tableName: 'cached_requests' });

    await queryInterface.sequelize.query(
      `
      DROP INDEX IF EXISTS idx_cached_requests_filters_gin;
      DROP INDEX IF EXISTS idx_archived_requests_filters_gin;
    `
    );
  },
};




