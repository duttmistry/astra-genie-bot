'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'gbq_jobs_control',
      {
        run_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        job_name: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        job_start_time: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        job_end_time: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        job_status: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        src_count: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        dest_count: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        reject_count: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
      },
      {
        schema: 'gg_india_sfe',
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('gbq_jobs_control', {
      schema: 'gg_india_sfe',
    });
  },
};
