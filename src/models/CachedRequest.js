import { defineRequestModel } from './RequestBase.js';

export default (sequelize, DataTypes) =>
  defineRequestModel(sequelize, DataTypes, {
    modelName: 'CachedRequest',
    tableName: 'cached_requests',
  });

