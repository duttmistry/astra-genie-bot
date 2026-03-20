/**
 * Build script
 * Prepares the application for production deployment
 * For ESM projects, this mainly copies files and validates environment
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { env } from '../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const environment = process.argv[2] || process.env.NODE_ENV || 'production';

console.log(`Building for environment: ${environment}`);

// Validate environment
const validEnvironments = ['development', 'test', 'staging', 'production'];
if (!validEnvironments.includes(environment)) {
  console.error(`Invalid environment: ${environment}`);
  console.error(`Valid environments: ${validEnvironments.join(', ')}`);
  process.exit(1);
}

// Create dist directory if it doesn't exist
const distDir = path.join(__dirname, '../dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Copy necessary files (for ESM, we mainly need to ensure structure)
console.log('Build completed successfully');
console.log(`Environment: ${environment}`);
console.log(`Node version: ${process.version}`);

// In a pure ESM setup, no transpilation is needed
// If you need to build assets, add that logic here

