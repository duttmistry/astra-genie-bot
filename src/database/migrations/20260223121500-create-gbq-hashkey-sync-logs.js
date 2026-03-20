'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    await queryInterface.createTable(
      { schema, tableName: 'gbq_hashkey_sync_logs' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        report_type: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        total_records: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        batch_size: {
          type: Sequelize.BIGINT,
          allowNull: false,
          defaultValue: 0,
        },
        total_files_to_upload: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        total_file_uploaded: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        job_started_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        job_ended_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        status: {
          type: Sequelize.STRING(50),
          allowNull: false,
          defaultValue: 'pending',
        },
        created_at: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'gbq_hashkey_sync_logs' });
  },
};
