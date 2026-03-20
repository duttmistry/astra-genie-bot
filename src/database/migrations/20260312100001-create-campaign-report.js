'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('campaign_report_s3', {
      time_key: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_position_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_position_code: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_desc: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      division_code: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      division_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      tm_hq_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      tm_hq_name: {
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
      asm: {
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
      rsm: {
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
      sm: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_oce_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      customer_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      customer_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_speciality: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_classification: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      customer_tagging: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      campaign_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      campaign_activity_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      doctor_category: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      month_period: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      call_event_time_slot: {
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
      digicx_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      medvol_flag: {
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
      ready_kare_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      asm_focused_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      rsm_focused_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      asm_top_50_flag: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      rsm_top_50_flag: {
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
      crm_doc_flag: {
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
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_campaign_report_s3_row_fp
      ON gg_india_sfe.campaign_report_s3 (row_fp);
      `,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `
      DROP INDEX CONCURRENTLY IF EXISTS gg_india_sfe.idx_campaign_report_s3_row_fp;
      `,
      { transaction: null }
    );
    await queryInterface.dropTable('campaign_report_s3');
  },
};
