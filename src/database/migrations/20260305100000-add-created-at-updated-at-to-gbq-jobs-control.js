'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const tableName = '"gg_india_sfe"."gbq_jobs_control"';
    await queryInterface.sequelize.query(`
      ALTER TABLE ${tableName}
        ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE ${tableName}
        ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);
  },

  async down(queryInterface) {
    await queryInterface.removeColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'updated_at'
    );

    await queryInterface.removeColumn(
      {
        tableName: 'gbq_jobs_control',
        schema: 'gg_india_sfe',
      },
      'created_at'
    );
  },
};
