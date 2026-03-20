/**
 * Code validation script
 * Validates code standards, structure, and quality before commit
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const errors = [];
const warnings = [];
const baseDir = path.join(__dirname, '..');
const srcDir = path.join(baseDir, 'src');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

const log = {
  error: (msg) => console.error(`${colors.red}✗ ${msg}${colors.reset}`),
  warning: (msg) => console.warn(`${colors.yellow}⚠ ${msg}${colors.reset}`),
  success: (msg) => console.log(`${colors.green}✓ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ ${msg}${colors.reset}`),
};

/**
 * Get all JavaScript files recursively
 */
function getAllJsFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);

  files.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      // Skip node_modules, coverage, etc.
      if (!['node_modules', 'coverage', '.git', 'dist', 'build'].includes(file)) {
        getAllJsFiles(filePath, fileList);
      }
    } else if (file.endsWith('.js') && !file.endsWith('.test.js') && !file.endsWith('.spec.js')) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

/**
 * Check if file content contains a pattern
 */
function containsPattern(filePath, pattern, errorMsg) {
  const content = fs.readFileSync(filePath, 'utf8');
  if (pattern.test(content)) {
    errors.push(`${filePath}: ${errorMsg}`);
    return true;
  }
  return false;
}

/**
 * Validate service methods return promises
 */
function validateServicePromises() {
  log.info('Validating service methods return promises...');
  const serviceFiles = getAllJsFiles(path.join(srcDir, 'modules')).filter((file) =>
    file.includes('/services/') && file.endsWith('.service.js')
  );

  serviceFiles.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    // Find all exported async functions
    const asyncFunctions = [];
    lines.forEach((line, index) => {
      if (line.includes('export const') && line.includes('async')) {
        const funcName = line.match(/export const (\w+)/)?.[1];
        if (funcName) {
          asyncFunctions.push({ name: funcName, startLine: index + 1 });
        }
      }
    });

    // Check each async function returns Promise
    asyncFunctions.forEach((func) => {
      const funcStart = func.startLine - 1;
      let funcEnd = funcStart;
      let braceCount = 0;
      let inFunction = false;

      for (let i = funcStart; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('{')) {
          braceCount++;
          inFunction = true;
        }
        if (line.includes('}')) {
          braceCount--;
          if (inFunction && braceCount === 0) {
            funcEnd = i;
            break;
          }
        }
      }

      const funcBody = lines.slice(funcStart, funcEnd + 1).join('\n');

      // Check for Promise.resolve or Promise.reject
      const hasPromiseResolve = /return\s+Promise\.resolve/.test(funcBody);
      const hasPromiseReject = /return\s+Promise\.reject/.test(funcBody);
      const hasDirectReturn = /return\s+(?!Promise\.(resolve|reject))[^;]+;/.test(funcBody);

      if (!hasPromiseResolve && !hasPromiseReject && hasDirectReturn) {
        errors.push(
          `${filePath}:${func.startLine} Service method '${func.name}' must return Promise.resolve() or Promise.reject()`
        );
      }
    });
  });
}

/**
 * Validate try-catch in async functions
 */
function validateTryCatch() {
  log.info('Validating try-catch blocks in async functions...');
  const jsFiles = getAllJsFiles(srcDir);

  jsFiles.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      // Check for async functions without try-catch
      if (line.includes('async') && (line.includes('export const') || line.includes('export function'))) {
        const funcStart = index;
        let funcEnd = funcStart;
        let braceCount = 0;
        let inFunction = false;
        let hasTryCatch = false;

        for (let i = funcStart; i < lines.length; i++) {
          const currentLine = lines[i];
          if (currentLine.includes('try {')) {
            hasTryCatch = true;
          }
          if (currentLine.includes('{')) {
            braceCount++;
            inFunction = true;
          }
          if (currentLine.includes('}')) {
            braceCount--;
            if (inFunction && braceCount === 0) {
              funcEnd = i;
              break;
            }
          }
        }

        // Skip if it's a controller (controllers can have early returns)
        if (filePath.includes('/controllers/')) {
          return;
        }

        // Services must have try-catch
        if (filePath.includes('/services/') && !hasTryCatch) {
          errors.push(`${filePath}:${funcStart + 1} Async function must have try-catch block`);
        }
      }
    });
  });
}

/**
 * Validate module structure
 */
function validateModuleStructure() {
  log.info('Validating module structure...');
  const modulesDir = path.join(srcDir, 'modules');

  if (!fs.existsSync(modulesDir)) {
    errors.push('Modules directory does not exist');
    return;
  }

  const modules = fs.readdirSync(modulesDir, { withFileTypes: true }).filter((dirent) => dirent.isDirectory());

  modules.forEach((module) => {
    const modulePath = path.join(modulesDir, module.name);

    // Check for controllers directory
    const controllersPath = path.join(modulePath, 'controllers');
    if (!fs.existsSync(controllersPath)) {
      errors.push(`${modulePath}: Missing 'controllers' directory`);
    }

    // Check for services directory
    const servicesPath = path.join(modulePath, 'services');
    if (!fs.existsSync(servicesPath)) {
      errors.push(`${modulePath}: Missing 'services' directory`);
    }

    // Check controller files follow naming convention
    if (fs.existsSync(controllersPath)) {
      const controllerFiles = getAllJsFiles(controllersPath);
      controllerFiles.forEach((file) => {
        const fileName = path.basename(file);
        if (!fileName.includes('.controller.js')) {
          errors.push(`${file}: Controller file must end with '.controller.js'`);
        }
      });
    }

    // Check service files follow naming convention
    if (fs.existsSync(servicesPath)) {
      const serviceFiles = getAllJsFiles(servicesPath);
      serviceFiles.forEach((file) => {
        const fileName = path.basename(file);
        if (!fileName.includes('.service.js')) {
          errors.push(`${file}: Service file must end with '.service.js'`);
        }
      });
    }
  });
}

/**
 * Check for duplicate code (simple pattern matching)
 */
function validateDuplicateCode() {
  log.info('Checking for duplicate code patterns...');
  const jsFiles = getAllJsFiles(srcDir);
  const codeBlocks = new Map();

  jsFiles.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    // Check for duplicate function patterns (same function name in multiple files)
    lines.forEach((line) => {
      const funcMatch = line.match(/export\s+(const|function)\s+(\w+)\s*=/);
      if (funcMatch) {
        const funcName = funcMatch[2];
        if (!codeBlocks.has(funcName)) {
          codeBlocks.set(funcName, []);
        }
        codeBlocks.get(funcName).push(filePath);
      }
    });
  });

  // Warn about potential duplicates
  codeBlocks.forEach((files, funcName) => {
    if (files.length > 1 && !funcName.startsWith('_')) {
      // Allow some common names
      const allowedDuplicates = ['getUserById', 'create', 'update', 'delete'];
      if (!allowedDuplicates.includes(funcName)) {
        warnings.push(`Potential duplicate function '${funcName}' found in: ${files.join(', ')}`);
      }
    }
  });
}

/**
 * Check for unhandled promises
 */
function validateUnhandledPromises() {
  log.info('Checking for unhandled promises...');
  const jsFiles = getAllJsFiles(srcDir);

  jsFiles.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      // Check for await without try-catch in async functions
      if (line.includes('await') && !line.includes('//')) {
        // Check if we're in a try-catch block
        let hasTryCatch = false;
        let braceCount = 0;

        for (let i = index; i >= 0; i--) {
          if (lines[i].includes('try {')) {
            hasTryCatch = true;
            break;
          }
          if (lines[i].includes('}')) braceCount++;
          if (lines[i].includes('{')) braceCount--;
          if (braceCount < 0) break;
        }

        // Skip controllers (they use next(error))
        if (filePath.includes('/controllers/')) {
          return;
        }

        // Services must have try-catch
        if (filePath.includes('/services/') && !hasTryCatch) {
          warnings.push(`${filePath}:${index + 1} 'await' without try-catch block`);
        }
      }

      // Check for promise chains without .catch()
      if (line.includes('.then(') && !line.includes('.catch(')) {
        const remainingLines = lines.slice(index, index + 10).join('\n');
        if (!remainingLines.includes('.catch(')) {
          warnings.push(`${filePath}:${index + 1} Promise chain without .catch() handler`);
        }
      }
    });
  });
}

/**
 * Validate imports
 */
function validateImports() {
  log.info('Validating imports...');
  const jsFiles = getAllJsFiles(srcDir);

  jsFiles.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      // Check for relative imports that might be incorrect
      if (line.includes("from '../") || line.includes("from '../../")) {
        // Check if the import path exists
        const importMatch = line.match(/from\s+['"](.+?)['"]/);
        if (importMatch) {
          const importPath = importMatch[1];
          const resolvedPath = path.resolve(path.dirname(filePath), importPath);
          const possiblePaths = [
            resolvedPath,
            resolvedPath + '.js',
            path.join(resolvedPath, 'index.js'),
          ];

          const pathExists = possiblePaths.some((p) => {
            try {
              return fs.existsSync(p) || fs.existsSync(p.replace(/\.js$/, ''));
            } catch {
              return false;
            }
          });

          if (!pathExists && !importPath.includes('node_modules')) {
            warnings.push(`${filePath}:${index + 1} Potential invalid import: ${importPath}`);
          }
        }
      }
    });
  });
}

/**
 * Run ESLint
 */
function runLinter() {
  log.info('Running ESLint...');
  try {
    execSync('npm run lint', { stdio: 'pipe', cwd: baseDir });
    log.success('ESLint passed');
  } catch (error) {
    const lintOutput = error.stdout?.toString() || error.stderr?.toString() || '';
    if (lintOutput) {
      errors.push('ESLint errors found. Run "npm run lint" to see details.');
      console.error(lintOutput);
    }
  }
}

/**
 * Main validation function
 */
function main() {
  console.log('\n🔍 Starting code validation...\n');

  // Run all validations
  validateServicePromises();
  validateTryCatch();
  validateModuleStructure();
  validateDuplicateCode();
  validateUnhandledPromises();
  validateImports();
  runLinter();

  // Print results
  console.log('\n' + '='.repeat(60));
  console.log('Validation Results');
  console.log('='.repeat(60));

  if (errors.length === 0 && warnings.length === 0) {
    log.success('All validations passed! ✓');
    console.log('');
    process.exit(0);
  }

  if (errors.length > 0) {
    console.log(`\n${colors.red}Errors (${errors.length}):${colors.reset}`);
    errors.forEach((error) => log.error(error));
  }

  if (warnings.length > 0) {
    console.log(`\n${colors.yellow}Warnings (${warnings.length}):${colors.reset}`);
    warnings.forEach((warning) => log.warning(warning));
  }

  console.log('');

  if (errors.length > 0) {
    console.log(`${colors.red}❌ Validation failed. Please fix the errors above.${colors.reset}\n`);
    process.exit(1);
  } else {
    console.log(`${colors.yellow}⚠ Validation completed with warnings.${colors.reset}\n`);
    process.exit(0);
  }
}

// Run validation
main();

