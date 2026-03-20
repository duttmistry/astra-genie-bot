'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'hcp_masters_s3';

    await queryInterface.createTable(
      { schema, tableName },
      {
        emp_division: { type: Sequelize.STRING(255), allowNull: true },
        employee_cd: { type: Sequelize.BIGINT, allowNull: true },
        employee_name: { type: Sequelize.STRING(255), allowNull: true },
        emp_position_cd: { type: Sequelize.BIGINT, allowNull: true },
        emp_position: { type: Sequelize.STRING(255), allowNull: true },
        emp_hq_id: { type: Sequelize.INTEGER, allowNull: true },
        emp_hq_name: { type: Sequelize.STRING(255), allowNull: true },
        full_address: { type: Sequelize.TEXT, allowNull: true },
        asm_emp_name: { type: Sequelize.STRING(255), allowNull: true },
        asm_alignment_id: { type: Sequelize.STRING(255), allowNull: true },
        asm_alignment_name: { type: Sequelize.STRING(255), allowNull: true },
        rsm_emp_name: { type: Sequelize.STRING(255), allowNull: true },
        rsm_alignment_id: { type: Sequelize.STRING(255), allowNull: true },
        rsm_alignment_name: { type: Sequelize.STRING(255), allowNull: true },
        cegedim_customer_id: { type: Sequelize.BIGINT, allowNull: true },
        drl_customer_oce_id: { type: Sequelize.BIGINT, allowNull: true },
        atf_id: { type: Sequelize.STRING(255), allowNull: true },
        aop_flag: { type: Sequelize.INTEGER, allowNull: true },
        doctor_name: { type: Sequelize.STRING(255), allowNull: true },
        classification_type: { type: Sequelize.STRING(255), allowNull: true },
        speciality_desc: { type: Sequelize.STRING(255), allowNull: true },
        segment_name: { type: Sequelize.STRING(255), allowNull: true },
        brand_segmentation: { type: Sequelize.TEXT, allowNull: true },
        activitytagging: { type: Sequelize.TEXT, allowNull: true },
        super_core_plus_flag: { type: Sequelize.INTEGER, allowNull: true },
        super_core_flag: { type: Sequelize.INTEGER, allowNull: true },
        digicx_flag: { type: Sequelize.INTEGER, allowNull: true },
        medvol_flag: { type: Sequelize.INTEGER, allowNull: true },
        pv_addition_flag: { type: Sequelize.INTEGER, allowNull: true },
        pv_frequency_flag: { type: Sequelize.INTEGER, allowNull: true },
        div_super_core_flag: { type: Sequelize.INTEGER, allowNull: true },
        div_super_core_star_flag: { type: Sequelize.INTEGER, allowNull: true },
        dsc_regain_flag: { type: Sequelize.INTEGER, allowNull: true },
        sog_flag: { type: Sequelize.INTEGER, allowNull: true },
        sog_hvi_flag: { type: Sequelize.INTEGER, allowNull: true },
        ready_kare_flag: { type: Sequelize.INTEGER, allowNull: true },
        asm_focused_flag: { type: Sequelize.INTEGER, allowNull: true },
        rsm_focused_flag: { type: Sequelize.INTEGER, allowNull: true },
        asm_top_50_flag: { type: Sequelize.INTEGER, allowNull: true },
        rsm_top_50_flag: { type: Sequelize.INTEGER, allowNull: true },
        tm_top_30_flag: { type: Sequelize.INTEGER, allowNull: true },
        top_70_hcp_compliance: { type: Sequelize.INTEGER, allowNull: true },
        crm_doc_flag: { type: Sequelize.INTEGER, allowNull: true },
        asm_top_n_flag: { type: Sequelize.INTEGER, allowNull: true },
        email: { type: Sequelize.STRING(255), allowNull: true },
        phone_number: { type: Sequelize.STRING(255), allowNull: true },
        city: { type: Sequelize.STRING(255), allowNull: true },
        state: { type: Sequelize.STRING(255), allowNull: true },
        locality_name: { type: Sequelize.STRING(255), allowNull: true },
        postal_code: { type: Sequelize.STRING(255), allowNull: true },
        time_key: { type: Sequelize.DATE, allowNull: true },
        vh_emp_name: { type: Sequelize.STRING(255), allowNull: true },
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
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_hcp_masters_s3_row_fp
      ON gg_india_sfe.hcp_masters_s3 (row_fp);
      `,
      { transaction: null } // required for CONCURRENTLY
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    const tableName = 'hcp_masters_s3';

    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_hcp_masters_s3_row_fp;
      `,
      { transaction: null } // required for CONCURRENTLY
    );

    await queryInterface.dropTable({ schema, tableName });
  },
};
