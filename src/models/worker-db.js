/**
 * Worker-specific database connection
 * Uses a single connection per worker thread instead of a connection pool
 * This prevents connection exhaustion when multiple workers are running
 */

import Sequelize from 'sequelize';
import config from '../config/database.js';
import 'dotenv/config';

// Get environment variables
const getEnv = (key, defaultValue) => process.env[key] || defaultValue;
const env = getEnv('NODE_ENV', 'development');

// Create Sequelize instance with SINGLE connection (no pool)
// Each worker thread gets exactly 1 connection
const sequelize = new Sequelize(
  config[env].database,
  config[env].username,
  config[env].password,
  {
    ...config[env],
    schema: config[env].schema,
    // Use single connection instead of pool
    pool: {
      max: 1, // Only 1 connection per worker
      min: 1, // Keep 1 connection always
      acquire: 60000, // 60 seconds timeout
      idle: 10000, // 10 seconds idle timeout
    },
    define: {
      timestamps: true,
      underscored: true,
      freezeTableName: true,
    },
  }
);

export default sequelize;

