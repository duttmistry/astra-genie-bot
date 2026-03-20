/**
 * Environment setup script
 * Copies .env.sample to .env if it doesn't exist
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const baseDir = path.join(__dirname, '..');
const envSamplePath = path.join(baseDir, '.env.sample');
const envPath = path.join(baseDir, '.env');

if (!fs.existsSync(envSamplePath)) {
  console.error('❌ .env.sample file not found!');
  process.exit(1);
}

if (fs.existsSync(envPath)) {
  console.log('⚠️  .env file already exists. Skipping...');
  console.log('   If you want to regenerate, delete .env first.');
  process.exit(0);
}

try {
  const envSampleContent = fs.readFileSync(envSamplePath, 'utf8');
  fs.writeFileSync(envPath, envSampleContent);
  console.log('✅ Created .env file from .env.sample');
  console.log('📝 Please edit .env with your configuration before running the application.');
} catch (error) {
  console.error('❌ Error creating .env file:', error.message);
  process.exit(1);
}




