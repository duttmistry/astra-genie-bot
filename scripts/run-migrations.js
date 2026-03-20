/**
 * Custom migration runner for ESM projects
 * - Supports PostgreSQL schemas
 * - Runs CommonJS migration files
 * - No sequelize-cli required
 * - SAFE for re-runs, Docker, CI
 */

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readdirSync } from 'fs';
import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

/* -------------------------------------------------------------------------- */
/* Setup                                                                        */
/* -------------------------------------------------------------------------- */

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load DB config (ESM)
const dbConfigModule = await import('../src/config/database.js');
const dbConfig = dbConfigModule.default || dbConfigModule;

// CLI args
const command = process.argv[2] || 'migrate';

// Env + schema
const env = process.env.NODE_ENV || 'development';
const config = dbConfig[env];
const schema = config.schema || process.env.DB_SCHEMA || 'gg_india_sfe';
console.log('schema: ', schema);

// Sequelize instance
const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  port: config.port,
  dialect: config.dialect,
  logging: config.logging || false,
  dialectOptions: config.dialectOptions,
  pool: config.pool,
});

// Migrations directory
const migrationsPath = join(__dirname, '..', 'src', 'database', 'migrations');

/* -------------------------------------------------------------------------- */
/* Helpers                                                                      */
/* -------------------------------------------------------------------------- */

// Read migration files
function getMigrationFiles() {
  return readdirSync(migrationsPath)
    .filter((f) => f.endsWith('.js')) // or .cjs if you prefer
    .sort()
    .map((file) => ({
      name: file.replace('.js', ''),
      path: join(migrationsPath, file),
    }));
}

// Load CommonJS migration inside ESM using vm
function loadMigration(migrationPath) {
  const fs = require('fs');
  const vm = require('vm');
  const path = require('path');

  const code = fs.readFileSync(migrationPath, 'utf8');

  const module = { exports: {} };
  const context = {
    module,
    exports: module.exports,
    require: createRequire(migrationPath),
    __dirname: path.dirname(migrationPath),
    __filename: migrationPath,
    console,
    process,
  };

  vm.createContext(context);
  vm.runInContext(code, context);

  return module.exports;
}

/* -------------------------------------------------------------------------- */
/* Schema Enforcement (CRITICAL FIX)                                           */
/* -------------------------------------------------------------------------- */

function patchQueryInterface(qi) {
  const originalCreateTable = qi.createTable.bind(qi);
  const originalDropTable = qi.dropTable.bind(qi);

  qi.createTable = (tableName, attributes, options = {}) => {
    const table = typeof tableName === 'string' ? { tableName, schema } : { ...tableName, schema };

    return originalCreateTable(table, attributes, options);
  };

  qi.dropTable = (tableName, options = {}) => {
    const table = typeof tableName === 'string' ? { tableName, schema } : { ...tableName, schema };

    return originalDropTable(table, options);
  };
}

/* -------------------------------------------------------------------------- */
/* Schema & SequelizeMeta                                                       */
/* -------------------------------------------------------------------------- */

// Ensure schema exists
async function ensureSchema() {
  await sequelize.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
}

// Ensure SequelizeMeta table exists inside schema
async function ensureSequelizeMeta() {
  const qi = sequelize.getQueryInterface();

  const exists = await qi.tableExists({
    tableName: 'SequelizeMeta',
    schema,
  });

  if (!exists) {
    await qi.createTable(
      { tableName: 'SequelizeMeta', schema },
      {
        name: {
          type: Sequelize.STRING,
          allowNull: false,
          primaryKey: true,
        },
      }
    );
  }
}

// ✅ FIXED: Correct migration check
async function isMigrationExecuted(name) {
  const rows = await sequelize.query(
    `SELECT 1 FROM "${schema}"."SequelizeMeta" WHERE name = :name LIMIT 1`,
    {
      replacements: { name },
      type: Sequelize.QueryTypes.SELECT,
    }
  );
  return rows.length > 0;
}

// ✅ FIXED: Idempotent insert
async function recordMigration(name) {
  await sequelize.query(
    `INSERT INTO "${schema}"."SequelizeMeta"(name)
     VALUES (:name)
     ON CONFLICT (name) DO NOTHING`,
    { replacements: { name } }
  );
}

// Remove migration record
async function unrecordMigration(name) {
  await sequelize.query(`DELETE FROM "${schema}"."SequelizeMeta" WHERE name = :name`, {
    replacements: { name },
  });
}

/* -------------------------------------------------------------------------- */
/* Migration Commands                                                           */
/* -------------------------------------------------------------------------- */

async function runMigrations() {
  await ensureSchema();
  await ensureSequelizeMeta();

  const qi = sequelize.getQueryInterface();

  // 🔥 APPLY SCHEMA PATCH
  patchQueryInterface(qi);

  for (const migration of getMigrationFiles()) {
    if (await isMigrationExecuted(migration.name)) {
      console.log(`== ${migration.name}: already executed`);
      continue;
    }

    console.log(`== ${migration.name}: migrating =======`);

    const { up } = loadMigration(migration.path);

    if (typeof up !== 'function') {
      throw new Error(`Migration ${migration.name} does not export "up"`);
    }

    await up(qi, Sequelize);
    await recordMigration(migration.name);

    console.log(`== ${migration.name}: migrated =======`);
  }
}

async function undoLastMigration() {
  await ensureSchema();
  await ensureSequelizeMeta();

  const rows = await sequelize.query(
    `SELECT name FROM "${schema}"."SequelizeMeta"
     ORDER BY name DESC LIMIT 1`,
    { type: Sequelize.QueryTypes.SELECT }
  );

  if (rows.length === 0) {
    console.log('No migrations to undo');
    return;
  }

  const migrationName = rows[0].name;
  const migration = getMigrationFiles().find((m) => m.name === migrationName);
  if (!migration) return;

  const qi = sequelize.getQueryInterface();
  patchQueryInterface(qi);

  const { down } = loadMigration(migration.path);
  if (typeof down === 'function') {
    await down(qi, Sequelize);
  }

  await unrecordMigration(migration.name);
  console.log(`== ${migration.name}: reverted =======`);
}

async function undoAllMigrations() {
  await ensureSchema();
  await ensureSequelizeMeta();

  const qi = sequelize.getQueryInterface();
  patchQueryInterface(qi);

  for (const migration of getMigrationFiles().reverse()) {
    if (await isMigrationExecuted(migration.name)) {
      console.log(`== ${migration.name}: reverting =======`);

      const { down } = loadMigration(migration.path);
      if (typeof down === 'function') {
        await down(qi, Sequelize);
      }

      await unrecordMigration(migration.name);
      console.log(`== ${migration.name}: reverted =======`);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Main                                                                         */
/* -------------------------------------------------------------------------- */

async function main() {
  try {
    await sequelize.authenticate();
    console.log(`✅ Connected | schema=${schema}`);

    if (command === 'migrate') await runMigrations();
    else if (command === 'undo') await undoLastMigration();
    else if (command === 'undo:all') await undoAllMigrations();
    else throw new Error(`Unknown command: ${command}`);

    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration error:', err);
    await sequelize.close();
    process.exit(1);
  }
}

main();
