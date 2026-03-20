import { Op } from 'sequelize';

/**
 * Build where clause from filters
 * Handles date ranges, operators, and other Sequelize query options
 * @param {Object} filters - Raw filters object
 * @returns {Object} Sequelize where clause
 */
export const buildWhereClause = (filters = {}) => {
  if (!filters || Object.keys(filters).length === 0) {
    return {};
  }

  const where = {};

  for (const [key, value] of Object.entries(filters)) {
    // Handle date range filters (e.g., { TIME_KEY: { gte: '2024-01-01', lte: '2024-12-31' } })
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const operators = {};

      if (value.gte !== undefined) operators[Op.gte] = value.gte;
      if (value.lte !== undefined) operators[Op.lte] = value.lte;
      if (value.gt !== undefined) operators[Op.gt] = value.gt;
      if (value.lt !== undefined) operators[Op.lt] = value.lt;
      if (value.eq !== undefined) operators[Op.eq] = value.eq;
      if (value.ne !== undefined) operators[Op.ne] = value.ne;
      if (value.in !== undefined) operators[Op.in] = value.in;
      if (value.notIn !== undefined) operators[Op.notIn] = value.notIn;
      if (value.like !== undefined) operators[Op.like] = value.like;
      if (value.iLike !== undefined) operators[Op.iLike] = value.iLike;

      if (Object.keys(operators).length > 0) {
        where[key] = operators;
      } else {
        // If it's an object but not operators, treat as direct value
        where[key] = value;
      }
    } else if (Array.isArray(value)) {
      // Handle array values as IN clause
      where[key] = { [Op.in]: value };
    } else {
      // Direct value match
      where[key] = value;
    }
  }

  return where;
};



