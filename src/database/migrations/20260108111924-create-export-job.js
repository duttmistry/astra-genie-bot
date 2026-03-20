'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'export_jobs',
      {
        job_id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
        },
        status: {
          type: Sequelize.ENUM('queued', 'running', 'completed', 'failed'),
          allowNull: false,
          defaultValue: 'queued',
        },
        payload: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        file_path: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        file_name: {
          type: Sequelize.STRING,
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
      },
      {
        schema: 'gg_india_sfe',
      }
    );

    // // Create index on status for efficient querying
    // await queryInterface.addIndex('export_jobs', ['status'], {
    //   schema: 'gg_india_sfe',
    // });

    // // Create index on created_at for ordering
    // await queryInterface.addIndex('export_jobs', ['created_at'], {
    //   schema: 'gg_india_sfe',
    // });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('export_jobs', {
      schema: 'gg_india_sfe',
    });

    // Drop the enum type
    await queryInterface.sequelize.query(
      "DROP TYPE IF EXISTS \"enum_export_jobs_status\";"
    );
  },
};





