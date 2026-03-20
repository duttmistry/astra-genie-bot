import { Model } from 'sequelize';

/**
 * Shared base definition for request-like models that store
 * user email, report key, filters, file info, and admin flag.
 *
 * Used by both `ArchivedRequest` and `CachedRequest` models to
 * avoid duplication while keeping the DB schema identical.
 *
 * @param {import('sequelize').Sequelize} sequelize
 * @param {typeof import('sequelize').DataTypes} DataTypes
 * @param {{ modelName: string, tableName: string }} options
 * @returns {typeof Model}
 */
export const defineRequestModel = (sequelize, DataTypes, { modelName, tableName }) => {
  class RequestModel extends Model {
    static associate() {
      // No associations currently
    }
  }

  RequestModel.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      user_email: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      report_key: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      filters: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      request_date: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      sharepoint_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      filename: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      is_admin: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName,
      tableName,
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      freezeTableName: true,
    }
  );

  return RequestModel;
};

