'use strict';
import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class UserGroupReportMapping extends Model {
    static associate(models) {
      // future associations
    }
  }

  UserGroupReportMapping.init(
    {
      group_name: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      report_key: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: 'UserGroupReportMapping',
      tableName: 'user_group_report_mapping',
      schema: 'gg_india_sfe',
      underscored: true,

      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',

      indexes: [
        {
          unique: true,
          fields: ['group_name', 'report_key'],
          name: 'ugrm_group_report_unique',
        },
      ],
    }
  );

  return UserGroupReportMapping;
};
