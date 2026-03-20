import { defineRequestModel } from './RequestBase.js';

export default (sequelize, DataTypes) =>
  defineRequestModel(sequelize, DataTypes, {
    modelName: 'ArchivedRequest',
    tableName: 'archived_requests',
  });

