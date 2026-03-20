'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add created_at column with default value
    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'call_and_rcpa_status_report' },
      'created_at',
      {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      }
    );

    // Add updated_at column with default value
    await queryInterface.addColumn(
      { schema: 'gg_india_sfe', tableName: 'call_and_rcpa_status_report' },
      'updated_at',
      {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      }
    );

    // Add comment to created_at column using raw SQL
    await queryInterface.sequelize.query(`
      COMMENT ON COLUMN "gg_india_sfe"."call_and_rcpa_status_report"."created_at" IS 'Timestamp when the record was created';
    `);

    // Add comment to updated_at column using raw SQL
    await queryInterface.sequelize.query(`
      COMMENT ON COLUMN "gg_india_sfe"."call_and_rcpa_status_report"."updated_at" IS 'Timestamp when the record was last updated';
    `);
  },

  async down(queryInterface, _Sequelize) {
    // Remove updated_at column first
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'call_and_rcpa_status_report' },
      'updated_at'
    );

    // Remove created_at column
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'call_and_rcpa_status_report' },
      'created_at'
    );
  },
};
