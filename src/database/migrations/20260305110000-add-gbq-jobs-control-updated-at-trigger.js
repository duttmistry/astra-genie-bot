'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE OR REPLACE FUNCTION gg_india_sfe.gbq_jobs_control_set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await queryInterface.sequelize.query(`
      DROP TRIGGER IF EXISTS gbq_jobs_control_updated_at_trigger
        ON gg_india_sfe.gbq_jobs_control;
    `);
    await queryInterface.sequelize.query(`
      CREATE TRIGGER gbq_jobs_control_updated_at_trigger
        BEFORE UPDATE ON gg_india_sfe.gbq_jobs_control
        FOR EACH ROW
        EXECUTE PROCEDURE gg_india_sfe.gbq_jobs_control_set_updated_at();
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      DROP TRIGGER IF EXISTS gbq_jobs_control_updated_at_trigger
        ON gg_india_sfe.gbq_jobs_control;
    `);
    await queryInterface.sequelize.query(`
      DROP FUNCTION IF EXISTS gg_india_sfe.gbq_jobs_control_set_updated_at();
    `);
  },
};
