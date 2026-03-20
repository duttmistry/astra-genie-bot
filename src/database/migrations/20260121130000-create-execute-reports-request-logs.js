'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'execute_reports_request_logs' },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        request_payload: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        request_headers: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        request_datetime: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        response_body: {
          type: Sequelize.JSONB,
          allowNull: true,
        },
        response_datetime: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        export_job_id: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: {
              schema,
              tableName: 'export_jobs',
            },
            key: 'job_id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
      }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'execute_reports_request_logs' },
      ['export_job_id'],
      { name: 'idx_execute_logs_export_job_id' }
    );

    await queryInterface.addIndex(
      { schema, tableName: 'execute_reports_request_logs' },
      ['request_datetime'],
      { name: 'idx_execute_logs_request_datetime' }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'execute_reports_request_logs' });
  },
};


