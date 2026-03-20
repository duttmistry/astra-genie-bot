'use strict';
import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class AdminUsers extends Model {
    static associate(models) {
      // future associations
    }
  }

  AdminUsers.init(
    {
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
      },

      status: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },

      deleted_at: {
        type: DataTypes.DATE,
      },
    },
    {
      sequelize,
      modelName: 'AdminUsers',
      tableName: 'admin_users',
      schema: 'gg_india_sfe',
      underscored: true,

      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',

      paranoid: true,
      deletedAt: 'deleted_at',
    }
  );

  return AdminUsers;
};
