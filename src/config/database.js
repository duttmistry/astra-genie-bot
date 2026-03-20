/**
 * Sequelize database configuration
 * Supports multiple environments: development, test, staging, production
 */
import 'dotenv/config';
import { Sequelize } from 'sequelize';

// Get environment variables directly for Sequelize CLI compatibility
const getEnv = (key, defaultValue) => process.env[key] || defaultValue;

const config = {
  development: {
    username: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'postgres'),
    database: getEnv('DB_NAME', 'boilerplate_db'),
    schema: getEnv('DB_SCHEMA', 'gg_india_sfe'),
    host: getEnv('DB_HOST', 'localhost'),
    port: parseInt(getEnv('DB_PORT', '5432')),
    dialect: 'postgres',
    logging: console.log,
    pool: {
      // IMPORTANT: Worker threads now use minimal pool (1 connection each) - see models/index.js
      // Main thread can use more connections for API requests
      // With concurrency: 1, we have: main thread (10) + 1 worker (1) = 11 connections max
      // If you increase concurrency, calculate: max = (total_allowed - (concurrency × 1)) / 1
      max: parseInt(getEnv('DB_POOL_MAX', '10')), // Main thread can use more for API requests
      min: parseInt(getEnv('DB_POOL_MIN', '2')),
      acquire: parseInt(getEnv('DB_POOL_ACQUIRE', '60000')), // 60 seconds
      idle: parseInt(getEnv('DB_POOL_IDLE', '10000')), // 10 seconds
      evict: parseInt(getEnv('DB_POOL_EVICT', '1000')), // Check every second
    },
  },
  test: {
    username: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'postgres'),
    database: `${getEnv('DB_NAME', 'boilerplate_db')}_test`,
    host: getEnv('DB_HOST', 'localhost'),
    schema: getEnv('DB_SCHEMA', 'gg_india_sfe'),
    port: parseInt(getEnv('DB_PORT', '5432')),
    dialect: 'postgres',
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  },
  staging: {
    username: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'postgres'),
    database: getEnv('DB_NAME', 'boilerplate_db'),
    host: getEnv('DB_HOST', 'localhost'),
    schema: getEnv('DB_SCHEMA', 'gg_india_sfe'),
    port: parseInt(getEnv('DB_PORT', '5432')),
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
    pool: {
      // IMPORTANT: Worker threads now use minimal pool (1 connection each) - see models/index.js
      // Main thread can use more connections for API requests
      // With concurrency: 1, we have: main thread (10) + 1 worker (1) = 11 connections max
      // If you increase concurrency, calculate: max = (total_allowed - (concurrency × 1)) / 1
      max: parseInt(getEnv('DB_POOL_MAX', '10')), // Main thread can use more for API requests
      min: parseInt(getEnv('DB_POOL_MIN', '2')),
      acquire: parseInt(getEnv('DB_POOL_ACQUIRE', '60000')),
      idle: parseInt(getEnv('DB_POOL_IDLE', '10000')),
      evict: parseInt(getEnv('DB_POOL_EVICT', '1000')),
    },
  },
  production: {
    username: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'postgres'),
    database: getEnv('DB_NAME', 'boilerplate_db'),
    host: getEnv('DB_HOST', 'localhost'),
    schema: getEnv('DB_SCHEMA', 'gg_india_sfe'),
    port: parseInt(getEnv('DB_PORT', '5432')),
    dialect: 'postgres',
    logging: console.log,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
    pool: {
      // IMPORTANT: Worker threads now use minimal pool (1 connection each) - see models/index.js
      // Main thread can use more connections for API requests
      // With concurrency: 1, we have: main thread (10) + 1 worker (1) = 11 connections max
      // If you increase concurrency, calculate: max = (total_allowed - (concurrency × 1)) / 1
      max: parseInt(getEnv('DB_POOL_MAX', '10')), // Main thread can use more for API requests
      min: parseInt(getEnv('DB_POOL_MIN', '2')),
      acquire: parseInt(getEnv('DB_POOL_ACQUIRE', '60000')), // 60 seconds
      idle: parseInt(getEnv('DB_POOL_IDLE', '10000')), // 10 seconds
      evict: parseInt(getEnv('DB_POOL_EVICT', '1000')), // Check every second
    },
  },
};

const env = getEnv('NODE_ENV', 'development');

// Export Sequelize instance for application use
export const sequelize = new Sequelize(
  config[env].database,
  config[env].username,
  config[env].password,
  {
    ...config[env],
    schema: config[env].schema,
    define: {
      timestamps: true,
      underscored: true,
      freezeTableName: true,
    },
  }
);

// Default export for Sequelize CLI and ESM imports
export default config;
