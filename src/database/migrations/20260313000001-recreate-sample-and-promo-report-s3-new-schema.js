'use strict';

/**
 * Migration: Drop old sample_and_promo_report_s3 and recreate with new schema
 * matching the GBQ source fields (TM/ASM/RSM hierarchy + customer + product columns).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'sample_and_promo_report_s3';

    // Drop existing index and table
    await queryInterface.sequelize.query(
      `DROP INDEX CONCURRENTLY IF EXISTS ${schema}.idx_sample_and_promo_report_s3_row_fp;`,
      { transaction: null }
    );
    await queryInterface.dropTable({ schema, tableName });

    // Create new table with updated schema
    await queryInterface.createTable(
      { schema, tableName },
      {
        time_period: { type: Sequelize.STRING(255), allowNull: true },
        tm_position_id: { type: Sequelize.INTEGER, allowNull: true },
        tm_position_code: { type: Sequelize.STRING(255), allowNull: true },
        tm_id: { type: Sequelize.INTEGER, allowNull: true },
        tm_desc: { type: Sequelize.STRING(255), allowNull: true },
        division_code: { type: Sequelize.INTEGER, allowNull: true },
        division_name: { type: Sequelize.STRING(255), allowNull: true },
        tm_hq_id: { type: Sequelize.INTEGER, allowNull: true },
        tm_hq_name: { type: Sequelize.STRING(255), allowNull: true },
        asm_position_id: { type: Sequelize.STRING(255), allowNull: true },
        asm_position_name: { type: Sequelize.STRING(255), allowNull: true },
        asm: { type: Sequelize.STRING(255), allowNull: true },
        rsm_position_id: { type: Sequelize.STRING(255), allowNull: true },
        rsm_position_name: { type: Sequelize.STRING(255), allowNull: true },
        rsm: { type: Sequelize.STRING(255), allowNull: true },
        sm_position_id: { type: Sequelize.STRING(255), allowNull: true },
        sm_position_name: { type: Sequelize.STRING(255), allowNull: true },
        sm: { type: Sequelize.STRING(255), allowNull: true },
        customer_oce_id: { type: Sequelize.BIGINT, allowNull: true },
        customer_id: { type: Sequelize.BIGINT, allowNull: true },
        customer_desc: { type: Sequelize.STRING(255), allowNull: true },
        customer_type: { type: Sequelize.STRING(255), allowNull: true },
        customer_classification: { type: Sequelize.STRING(255), allowNull: true },
        customer_speciality: { type: Sequelize.STRING(255), allowNull: true },
        customer_segment: { type: Sequelize.STRING(255), allowNull: true },
        customer_tagging: { type: Sequelize.TEXT, allowNull: true },
        sample_type: { type: Sequelize.STRING(255), allowNull: true },
        product_name: { type: Sequelize.STRING(255), allowNull: true },
        customer_category: { type: Sequelize.TEXT, allowNull: true },
        sample_quantity: { type: Sequelize.INTEGER, allowNull: true },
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
        aop_flag: { type: Sequelize.INTEGER, allowNull: true },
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
      `CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_sample_and_promo_report_s3_row_fp
       ON ${schema}.${tableName} (row_fp);`,
      { transaction: null }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    const tableName = 'sample_and_promo_report_s3';

    await queryInterface.sequelize.query(
      `DROP INDEX CONCURRENTLY IF EXISTS ${schema}.idx_sample_and_promo_report_s3_row_fp;`,
      { transaction: null }
    );
    await queryInterface.dropTable({ schema, tableName });
  },
};
