'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'astra_report_s3' },
      {
        time_key: { type: Sequelize.DATEONLY, allowNull: true },
        psr_position_id: { type: Sequelize.BIGINT, allowNull: true },
        psr_position_name: { type: Sequelize.TEXT, allowNull: true },
        psr_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        psr_name: { type: Sequelize.TEXT, allowNull: true },
        division_code: { type: Sequelize.TEXT, allowNull: true },
        division_name: { type: Sequelize.TEXT, allowNull: true },
        psr_hq_id: { type: Sequelize.BIGINT, allowNull: true },
        psr_hq_name: { type: Sequelize.TEXT, allowNull: true },
        asm_position_id: { type: Sequelize.BIGINT, allowNull: true },
        asm_position_name: { type: Sequelize.TEXT, allowNull: true },
        asm_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        asm_name: { type: Sequelize.TEXT, allowNull: true },
        rsm_position_id: { type: Sequelize.BIGINT, allowNull: true },
        rsm_position_name: { type: Sequelize.TEXT, allowNull: true },
        rsm_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        rsm_name: { type: Sequelize.TEXT, allowNull: true },
        rsm_category: { type: Sequelize.TEXT, allowNull: true },
        sm_position_id: { type: Sequelize.BIGINT, allowNull: true },
        sm_position_name: { type: Sequelize.TEXT, allowNull: true },
        sm_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        sm_name: { type: Sequelize.TEXT, allowNull: true },
        nsm_position_id: { type: Sequelize.BIGINT, allowNull: true },
        nsm_position_name: { type: Sequelize.TEXT, allowNull: true },
        nsm_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        nsm_name: { type: Sequelize.TEXT, allowNull: true },
        dh_position_id: { type: Sequelize.BIGINT, allowNull: true },
        dh_position_name: { type: Sequelize.TEXT, allowNull: true },
        dh_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        dh_name: { type: Sequelize.TEXT, allowNull: true },
        vh_position_id: { type: Sequelize.BIGINT, allowNull: true },
        vh_position_name: { type: Sequelize.TEXT, allowNull: true },
        vh_emp_id: { type: Sequelize.BIGINT, allowNull: true },
        vh_name: { type: Sequelize.TEXT, allowNull: true },
        state: { type: Sequelize.TEXT, allowNull: true },
        vertical: { type: Sequelize.TEXT, allowNull: true },
        tech_kpi_name: { type: Sequelize.TEXT, allowNull: true },
        sfe_business_kpi: { type: Sequelize.TEXT, allowNull: true },
        kpi_value: { type: Sequelize.TEXT, allowNull: true },
        current_flg: { type: Sequelize.TEXT, allowNull: true },
        kpi_category: { type: Sequelize.TEXT, allowNull: true },
        kpi_category_order: { type: Sequelize.BIGINT, allowNull: true },
        kpi_order: { type: Sequelize.BIGINT, allowNull: true },
        cohort_name: { type: Sequelize.TEXT, allowNull: true },
        kpi_format: { type: Sequelize.TEXT, allowNull: true },
        role: { type: Sequelize.TEXT, allowNull: true },
        mandate: { type: Sequelize.TEXT, allowNull: true },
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'astra_report_s3',
    });
  },
};
