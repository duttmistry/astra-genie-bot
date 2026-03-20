'use strict';
import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class DefaultFilters extends Model {
    static associate(models) {
      // Optional future associations
      // DefaultFilters.belongsTo(models.ReportMaster, {
      //   foreignKey: 'report_key',
      //   targetKey: 'key'
      // });
    }
  }

  DefaultFilters.init(
    {
      user_email: {
        type: DataTypes.STRING(150),
        allowNull: false
      },

      report_key: {
        type: DataTypes.TEXT,
        allowNull: false
      },

      filters: {
        type: DataTypes.JSONB,
        allowNull: false
      }
    },
    {
      sequelize,
      modelName: 'DefaultFilters',
      tableName: 'default_filters',
      schema: 'gg_india_sfe',
      underscored: true,

      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',

      indexes: [
        {
          unique: true,
          fields: ['user_email', 'report_key'],
          name: 'default_filters_user_report_key_unique'
        }
      ]
    }
  );

  return DefaultFilters;
};
