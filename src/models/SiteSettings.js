import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class SiteSetting extends Model {
    static associate(models) {
      // No associations for now
    }
  }

  SiteSetting.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      key: {
        type: DataTypes.STRING(255),
        unique: true,
      },
      value: DataTypes.TEXT,
      information: DataTypes.STRING(255),
      section: DataTypes.STRING(255),
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'SiteSetting',
      tableName: 'site_settings',
      schema: 'gg_india_sfe',
      underscored: true,
      paranoid: true,
      deletedAt: 'deleted_at',
      timestamps: true,
    }
  );

  return SiteSetting;
};
