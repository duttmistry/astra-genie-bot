'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'report_schedule_job_logs';

    await queryInterface.createTable(
      { schema, tableName },
      {
        id: {
          type: Sequelize.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: Sequelize.literal('gen_random_uuid()'),
        },
        report_schedule_id: {
          type: Sequelize.BIGINT,
          allowNull: true,
          references: {
            model: { schema, tableName: 'report_schedules' },
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        export_job_id: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: { schema, tableName: 'export_jobs' },
            key: 'job_id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'queued',
        },
        started_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        completed_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        error_message: {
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

    await queryInterface.addIndex({ schema, tableName }, ['report_schedule_id'], {
      name: 'idx_report_schedule_job_logs_schedule_id',
    });
    await queryInterface.addIndex({ schema, tableName }, ['export_job_id'], {
      name: 'idx_report_schedule_job_logs_export_job_id',
    });
    await queryInterface.addIndex({ schema, tableName }, ['status'], {
      name: 'idx_report_schedule_job_logs_status',
    });
    await queryInterface.addIndex({ schema, tableName }, ['started_at'], {
      name: 'idx_report_schedule_job_logs_started_at',
    });
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    const tableName = 'report_schedule_job_logs';
    await queryInterface.dropTable({ schema, tableName });
  },
};

