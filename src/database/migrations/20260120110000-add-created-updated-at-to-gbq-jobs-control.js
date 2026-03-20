'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add created_at column
    await queryInterface.addColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'created_at',
      {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      }
    );

    // Add updated_at column
    await queryInterface.addColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'updated_at',
      {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      }
    );
  },

  async down(queryInterface) {
    // Remove updated_at column
    await queryInterface.removeColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'updated_at'
    );

    // Remove created_at column
    await queryInterface.removeColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'created_at'
    );
  },
};
