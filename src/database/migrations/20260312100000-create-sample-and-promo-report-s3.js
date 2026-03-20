'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sample_and_promo_report_s3', {
      employee_cd: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      employee_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      employee_name_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      emp_position_code: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      emp_position: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      emp_hq_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      division_code: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      emp_division: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      division_code_1: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      asm_emp_code: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      asm_emp_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_alignment_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_emp_code: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      rsm_emp_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_alignment_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_emp_code: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      sm_emp_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_alignment_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      nsm_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      dh_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      vh_alignment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      time_key: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      time_key_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      time_id: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      time_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      emp_hq_name_1: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      cegedim_customer_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      drl_customer_oce_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      doctor_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      doctor_name_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      speciality_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      classification_type: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      doctor_segment: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      doctor_tagging: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      customer_type: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      doctor_category: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sample_type: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sample_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sample_info: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sample_quantity: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      sample_value: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      super_core_plus_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      super_core_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      digicx_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      medvol_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      pv_addition_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      pv_frequency_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      div_super_core_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      div_super_core_star_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      dsc_regain_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sog_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sog_hvi_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ready_kare_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_focused_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_focused_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_top_50_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_top_50_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_top_30_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      crm_doc_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_top_n_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      aop_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      row_fp: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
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
    });

    await queryInterface.sequelize.query(
      `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sample_and_promo_report_s3_row_fp
      ON gg_india_sfe.sample_and_promo_report_s3 (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_sample_and_promo_report_s3_row_fp;
      `,
      { transaction: null }
    );
    await queryInterface.dropTable('sample_and_promo_report_s3');
  },
};
