'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const schema = 'gg_india_sfe';

    await queryInterface.dropTable({ schema, tableName: 'mv_refresh_runs' });

    await queryInterface.sequelize.query(
      `DROP TYPE IF EXISTS "${schema}"."enum_mv_refresh_runs_trigger_type";`
    );
    await queryInterface.sequelize.query(
      `DROP TYPE IF EXISTS "${schema}"."enum_mv_refresh_runs_status";`
    );
  },

  async down() {
    // Recreating mv_refresh_runs would require the previous migration; leave empty or re-run 20260203000000
  },
};
