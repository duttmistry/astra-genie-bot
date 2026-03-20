'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rcpa_report_s3', {
      tm_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_position: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_position_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      division: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_hq_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      asm_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_position_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_position_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      rsm_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_position_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rsm_position_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      sm_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_position_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sm_position_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_oce_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      customer_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      customer_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_classification: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_speciality: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_tagging: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      rsm_focused_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      asm_focused_flag: {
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
      digicx_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      medvol_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      crm_doc_flag: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      super_core_plus_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      super_core_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      pv_addition_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      pv_frequency_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      div_super_core_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      div_super_core_star_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      dsc_regain_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      sog_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      sog_hvi_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_top_30_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      top_70_hcp_compliance: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      asm_top_n_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      aop_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      brand_detail: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rcpa_submitted_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      rcpa_time: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      rcpa_time_category: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      customer_category: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      drl_rcpa: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      comp_rcpa: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      drl_rcpa_val: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      comp_rcpa_val: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      time_key_desc: {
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
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_unique_rcpa_report_s3_row_fp
      ON gg_india_sfe.rcpa_report_s3 (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_unique_rcpa_report_s3_row_fp;
      `,
      { transaction: null }
    );
    await queryInterface.dropTable('rcpa_report_s3');
  },
};
