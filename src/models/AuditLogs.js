'use strict';
import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class AuditLogs extends Model {
    static associate(models) {
      // No associations for audit logs
    }
  }

  AuditLogs.init(
    {
      event_name: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      action_value: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      category: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      severity: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      typical_outcome: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      logged_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'AuditLogs',
      tableName: 'audit_logs',
      schema: 'gg_india_sfe',
      underscored: true,

      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return AuditLogs;
};
