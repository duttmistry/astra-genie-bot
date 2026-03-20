/**
 * Custom seeder runner for ESM projects
 * Runs Sequelize seeders programmatically, handling CommonJS seeder files
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readdirSync } from 'fs';
import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load database config (ESM import)
const dbConfigModule = await import('../src/config/database.js');
const dbConfig = dbConfigModule.default || dbConfigModule;

// Get command from args
const command = process.argv[2] || 'seed';

// Get environment
const env = process.env.NODE_ENV || 'development';
const config = dbConfig[env];

// Initialize Sequelize
const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  port: config.port,
  dialect: config.dialect,
  logging: config.logging || false,
  dialectOptions: config.dialectOptions,
  pool: config.pool,
});

// Seeder directory
const seedersPath = join(__dirname, '..', 'src', 'database', 'seeders');

// Get all seeder files
function getSeederFiles() {
  const files = readdirSync(seedersPath)
    .filter((file) => file.endsWith('.js'))
    .sort();
  return files.map((file) => ({
    name: file.replace('.js', ''),
    path: join(seedersPath, file),
  }));
}

// Load seeder file using vm to handle CommonJS in ESM project
function loadSeeder(seederPath) {
  // Read the file content
  const fs = require('fs');
  const vm = require('vm');
  const path = require('path');

  const code = fs.readFileSync(seederPath, 'utf8');

  // Create a CommonJS-like context
  const module = { exports: {} };
  const exports = module.exports;

  // Create a require function that can load other modules
  const createRequire = (filename) => {
    const { createRequire: cr } = require('module');
    return cr(filename);
  };

  // Create a context with module, exports, require, and Sequelize
  const context = {
    module,
    exports,
    require: createRequire(seederPath),
    __dirname: path.dirname(seederPath),
    __filename: seederPath,
    console,
    process,
  };

  // Execute the seeder file in the CommonJS context
  vm.createContext(context);
  vm.runInContext(code, context);

  return {
    up: module.exports.up,
    down: module.exports.down,
  };
}

// Check if seeder has been run
async function isSeederExecuted(name) {
  // With QueryTypes.SELECT, sequelize.query returns an array of rows (not [rows, metadata])
  const rows = await sequelize.query(`SELECT name FROM "SequelizeData" WHERE name = :name`, {
    replacements: { name },
    type: sequelize.QueryTypes.SELECT,
  });

  return Array.isArray(rows) && rows.length > 0;
}

// Record seeder in SequelizeData (idempotent)
async function recordSeeder(name) {
  await sequelize.query(
    `INSERT INTO "SequelizeData" (name) VALUES (:name)
     ON CONFLICT (name) DO NOTHING`,
    {
      replacements: { name },
    }
  );
}

// Remove seeder from SequelizeData
async function unrecordSeeder(name) {
  await sequelize.query(`DELETE FROM "SequelizeData" WHERE name = :name`, {
    replacements: { name },
  });
}

// Ensure SequelizeData table exists
async function ensureSequelizeData() {
  const queryInterface = sequelize.getQueryInterface();
  const tableExists = await queryInterface.tableExists('SequelizeData');

  if (!tableExists) {
    await queryInterface.createTable('SequelizeData', {
      name: {
        type: sequelize.Sequelize.STRING,
        allowNull: false,
        unique: true,
        primaryKey: true,
      },
    });
  }
}

// Run seeders
async function runSeeders() {
  await ensureSequelizeData();
  const seeders = getSeederFiles();
  const queryInterface = sequelize.getQueryInterface();

  for (const seeder of seeders) {
    const executed = await isSeederExecuted(seeder.name);
    if (!executed) {
      console.log(`== ${seeder.name}: seeding =======`);
      const seederModule = loadSeeder(seeder.path);
      await seederModule.up(queryInterface, sequelize.Sequelize);
      await recordSeeder(seeder.name);
      console.log(`== ${seeder.name}: seeded =======`);
    } else {
      console.log(`== ${seeder.name}: already executed, skipping`);
    }
  }
}

// Undo all seeders
async function undoAllSeeders() {
  await ensureSequelizeData();
  const seeders = getSeederFiles().reverse();
  const queryInterface = sequelize.getQueryInterface();

  for (const seeder of seeders) {
    const executed = await isSeederExecuted(seeder.name);
    if (executed) {
      console.log(`== ${seeder.name}: reverting =======`);
      const seederModule = loadSeeder(seeder.path);
      if (seederModule.down) {
        await seederModule.down(queryInterface, sequelize.Sequelize);
      }
      await unrecordSeeder(seeder.name);
      console.log(`== ${seeder.name}: reverted =======`);
    }
  }
}

// Undo last executed seeder only
async function undoLastSeeder() {
  await ensureSequelizeData();
  const queryInterface = sequelize.getQueryInterface();

  // Get last executed seeder from SequelizeData
  const rows = await sequelize.query(
    `SELECT name FROM "SequelizeData" ORDER BY name DESC LIMIT 1`,
    { type: sequelize.QueryTypes.SELECT }
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    console.log('No seeders to undo');
    return;
  }

  const seederName = rows[0].name;
  const seeder = getSeederFiles().find((s) => s.name === seederName);
  if (!seeder) {
    console.log(`Seeder file not found for ${seederName}, skipping undo.`);
    await unrecordSeeder(seederName);
    return;
  }

  console.log(`== ${seeder.name}: reverting =======`);
  const seederModule = loadSeeder(seeder.path);
  if (seederModule.down) {
    await seederModule.down(queryInterface, sequelize.Sequelize);
  }
  await unrecordSeeder(seeder.name);
  console.log(`== ${seeder.name}: reverted =======`);
}

// Reset a specific seeder (remove from SequelizeData so it can run again)
async function resetSeeder(seederName) {
  await ensureSequelizeData();
  const executed = await isSeederExecuted(seederName);
  if (executed) {
    await unrecordSeeder(seederName);
    console.log(`✅ Seeder "${seederName}" has been reset and can be run again.`);
  } else {
    console.log(`ℹ️  Seeder "${seederName}" is not marked as executed.`);
  }
}

// Main function
async function main() {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');

    if (command === 'seed') {
      await runSeeders();
      console.log('Seeders completed successfully.');
    } else if (command === 'undo:last') {
      await undoLastSeeder();
      console.log('Last seeder undone successfully.');
    } else if (command === 'undo:all') {
      await undoAllSeeders();
      console.log('All seeders undone successfully.');
    } else if (command.startsWith('reset:')) {
      const seederName = command.replace('reset:', '');
      if (!seederName) {
        console.error('Please provide a seeder name: reset:<seeder-name>');
        process.exit(1);
      }
      await resetSeeder(seederName);
    } else {
      console.error(`Unknown command: ${command}`);
      console.log('Available commands:');
      console.log('  seed              - Run all pending seeders');
      console.log('  undo:last         - Undo the last executed seeder');
      console.log('  undo:all          - Undo all executed seeders');
      console.log(
        '  reset:<name>      - Reset a specific seeder (e.g., reset:20260120000001-seed-report-master)'
      );
      process.exit(1);
    }

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Seeder error:', error);
    await sequelize.close();
    process.exit(1);
  }
}

main();
