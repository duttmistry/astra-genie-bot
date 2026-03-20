'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = { schema: 'gg_india_sfe', tableName: 'report_schedules' };

    // 1) Allow delivery_type to store comma-separated values (e.g. entire_excel_report,summary)
    await queryInterface.changeColumn(table, 'delivery_type', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });

    // 2) Remove columns if they exist (no-op if already dropped or never existed)
    const sequelize = queryInterface.sequelize;
    await sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules DROP COLUMN IF EXISTS report_key;
    `);
    await sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules DROP COLUMN IF EXISTS email;
    `);
    await sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules DROP COLUMN IF EXISTS last_gbq_sync_date;
    `);
    await sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules DROP COLUMN IF EXISTS last_data_sync_date;
    `);
  },

  async down(queryInterface, Sequelize) {
    const table = { schema: 'gg_india_sfe', tableName: 'report_schedules' };

    // Restore delivery_type to shorter single value
    await queryInterface.changeColumn(table, 'delivery_type', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });

    // Re-add columns (optional; only if you need to reverse the drop)
    await queryInterface.addColumn(table, 'report_key', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn(table, 'email', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn(table, 'last_gbq_sync_date', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn(table, 'last_data_sync_date', { type: Sequelize.DATE, allowNull: true });
  },
};
