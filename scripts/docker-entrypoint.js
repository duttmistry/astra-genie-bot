/**
 * Docker entrypoint script
 * Runs migrations and starts the server
 */
import 'dotenv/config';
import { execSync } from 'child_process';
import logger from '../src/utils/logger.js';

const runMigrations = process.env.RUN_MIGRATIONS !== 'false';

async function main() {
  try {
    if (runMigrations) {
      logger.info('Running database migrations...');
      try {
        execSync('npm run migrate', { stdio: 'inherit' });
        logger.info('Migrations completed successfully');
      } catch (error) {
        logger.error('Migration failed:', error);
        process.exit(1);
      }
    } else {
      logger.info('Skipping migrations (RUN_MIGRATIONS=false)');
    }

    // Start the server
    logger.info('Starting server...');
    const command = process.argv[2] || 'start';
    execSync(`npm ${command}`, { stdio: 'inherit' });
  } catch (error) {
    logger.error('Entrypoint error:', error);
    process.exit(1);
  }
}

main();

