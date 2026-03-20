'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class VwAstraChrtDivisionKpiMstrData extends Model {
    static associate() {
      // No associations for this view/table
    }
  }

  VwAstraChrtDivisionKpiMstrData.init(
    {
      time_key: DataTypes.DATEONLY,
      division_code: DataTypes.BIGINT,
      division_name: DataTypes.TEXT,
      sfe_tech_kpi: DataTypes.TEXT,
      sfe_business_kpi: DataTypes.TEXT,
      role: DataTypes.TEXT,
      current_flg: DataTypes.TEXT,
      create_dt: DataTypes.DATEONLY,
      last_modified_dt: DataTypes.DATEONLY,
      kpi_type: DataTypes.TEXT,
      cohort_name: DataTypes.TEXT,
      kpi_category: DataTypes.TEXT,
      kpi_category_order: DataTypes.BIGINT,
      kpi_order: DataTypes.BIGINT,
      kpi_format: DataTypes.TEXT,
      lb_tech_kpi: DataTypes.TEXT,
      lb_business_kpi: DataTypes.TEXT,
      weight: DataTypes.BIGINT,
      min_prcnt_threshold: DataTypes.TEXT,
      max_prcnt_threshold: DataTypes.TEXT,
      min_score: DataTypes.BIGINT,
      max_score: DataTypes.BIGINT,
      role_type: DataTypes.TEXT,
      buckt_1_min: DataTypes.TEXT,
      buckt_1_max: DataTypes.TEXT,
      buckt_1_exptd_coverage: DataTypes.TEXT,
      buckt_2_min: DataTypes.TEXT,
      buckt_2_max: DataTypes.TEXT,
      buckt_2_exptd_coverage: DataTypes.TEXT,
      buckt_3_min: DataTypes.TEXT,
      buckt_3_max: DataTypes.TEXT,
      buckt_3_exptd_coverage: DataTypes.TEXT,
      buckt_4_min: DataTypes.TEXT,
      buckt_4_max: DataTypes.TEXT,
      buckt_4_exptd_coverage: DataTypes.TEXT,
      lb_sfe_mapping_code: DataTypes.TEXT,
      apl_ranking: DataTypes.BIGINT,
      kpi_desc: DataTypes.TEXT,
      mandate: DataTypes.TEXT,
      hash_key: DataTypes.TEXT,
      lb_kpi_value_type: DataTypes.STRING(50),
      source: DataTypes.STRING(50),
      load_flag: DataTypes.BOOLEAN,
      row_fp: DataTypes.BIGINT,
    },
    {
      sequelize,
      modelName: 'VwAstraChrtDivisionKpiMstrData',
      tableName: 'vw_astra_chrt_division_kpi_mstr_data',
      schema: 'gg_india_sfe',
      timestamps: false,
      freezeTableName: true,
    }
  );

  // This table/view does not have a primary key column; prevent Sequelize from assuming an id exists
  VwAstraChrtDivisionKpiMstrData.removeAttribute('id');

  return VwAstraChrtDivisionKpiMstrData;
};
