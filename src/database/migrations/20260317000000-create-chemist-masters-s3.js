'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'chemist_masters_s3';

    await queryInterface.createTable(
      { schema, tableName },
      {
        emp_division: { type: Sequelize.STRING(255), allowNull: true },
        employee_cd: { type: Sequelize.BIGINT, allowNull: true },
        employee_name: { type: Sequelize.STRING(255), allowNull: true },
        emp_position_code: { type: Sequelize.DOUBLE, allowNull: true },
        emp_position: { type: Sequelize.STRING(255), allowNull: true },
        emp_hq_id: { type: Sequelize.BIGINT, allowNull: true },
        emp_hq_name: { type: Sequelize.STRING(255), allowNull: true },
        address: { type: Sequelize.STRING(255), allowNull: true },
        asm_emp_name: { type: Sequelize.STRING(255), allowNull: true },
        asm_alignment_id: { type: Sequelize.STRING(255), allowNull: true },
        asm_alignment_name: { type: Sequelize.STRING(255), allowNull: true },
        rsm_emp_name: { type: Sequelize.STRING(255), allowNull: true },
        rsm_alignment_id: { type: Sequelize.STRING(255), allowNull: true },
        rsm_alignment_name: { type: Sequelize.STRING(255), allowNull: true },
        chemist_id: { type: Sequelize.DOUBLE, allowNull: true },
        chemist_name: { type: Sequelize.STRING(255), allowNull: true },
        email: { type: Sequelize.STRING(255), allowNull: true },
        phone_number: { type: Sequelize.STRING(255), allowNull: true },
        city: { type: Sequelize.STRING(255), allowNull: true },
        state: { type: Sequelize.STRING(255), allowNull: true },
        postal_code: { type: Sequelize.STRING(255), allowNull: true },
        time_key: { type: Sequelize.DATE, allowNull: true },
        row_fp: { type: Sequelize.BIGINT, allowNull: true },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_chemist_masters_s3_row_fp
      ON ${schema}.${tableName} (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    const tableName = 'chemist_masters_s3';

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_chemist_masters_s3_row_fp;
      `,
      { transaction: null }
    );

    await queryInterface.dropTable({ schema, tableName });
  },
};
