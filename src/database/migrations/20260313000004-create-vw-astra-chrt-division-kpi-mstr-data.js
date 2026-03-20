'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS "gg_india_sfe"');
    await queryInterface.createTable(
      { tableName: 'vw_astra_chrt_division_kpi_mstr_data', schema: 'gg_india_sfe' },
      {
        time_key: {
          type: Sequelize.DATEONLY,
          allowNull: true,
        },
        division_code: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        division_name: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        sfe_tech_kpi: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        sfe_business_kpi: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        role: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        current_flg: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        create_dt: {
          type: Sequelize.DATEONLY,
          allowNull: true,
        },
        last_modified_dt: {
          type: Sequelize.DATEONLY,
          allowNull: true,
        },
        kpi_type: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        cohort_name: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        kpi_category: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        kpi_category_order: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        kpi_order: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        kpi_format: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        lb_tech_kpi: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        lb_business_kpi: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        weight: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        min_prcnt_threshold: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        max_prcnt_threshold: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        min_score: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        max_score: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        role_type: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_1_min: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_1_max: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_1_exptd_coverage: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_2_min: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_2_max: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_2_exptd_coverage: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_3_min: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_3_max: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_3_exptd_coverage: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_4_min: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_4_max: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        buckt_4_exptd_coverage: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        lb_sfe_mapping_code: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        apl_ranking: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        kpi_desc: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        mandate: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        hash_key: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        LB_KPI_VALUE_TYPE: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        SOURCE: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        LOAD_FLAG: {
          type: Sequelize.BOOLEAN,
          allowNull: true,
        },
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable({
      tableName: 'vw_astra_chrt_division_kpi_mstr_data',
      schema: 'gg_india_sfe',
    });
  },
};
