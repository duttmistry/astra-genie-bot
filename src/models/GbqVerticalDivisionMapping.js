'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class GbqVerticalDivisionMapping extends Model {
    static associate() {
      // no associations for now
    }
  }

  GbqVerticalDivisionMapping.init(
    {
      DIVISION_CODE: DataTypes.INTEGER,
      EMP_DIVISION: DataTypes.STRING(255),
      CLUSTER_ACTUAL: DataTypes.STRING(255),
      TIME_KEY: DataTypes.DATEONLY,
      LOAD_DATE: DataTypes.DATEONLY,
      hash_key: DataTypes.STRING(255),
    },
    {
      sequelize,
      modelName: 'GbqVerticalDivisionMapping',
      tableName: 'gbq_vertical_division_mapping',
      schema: 'gg_india_sfe',
      underscored: false,
      timestamps: false,
      freezeTableName: true,
    }
  );

  return GbqVerticalDivisionMapping;
};
