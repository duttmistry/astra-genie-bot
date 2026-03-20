/**
 * Module generation script
 * Generates complete module with model, controllers, services, routes, validators, and migration
 * Usage: node scripts/generate.js <module-name> <resource-name> [fields]
 * Example: node scripts/generate.js projects task name:string,description:text,status:string
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const moduleName = process.argv[2];
const resourceName = process.argv[3];
const fieldsArg = process.argv[4] || '';

if (!moduleName || !resourceName) {
  console.error('Usage: node scripts/generate.js <module-name> <resource-name> [fields]');
  console.error('Example: node scripts/generate.js projects task name:string,description:text,status:string');
  console.error('\nModule name: The module folder name (e.g., projects, users)');
  console.error('Resource name: The resource name (e.g., task, product)');
  console.error('Fields: Comma-separated field definitions (e.g., name:string,price:decimal)');
  process.exit(1);
}

const ResourceName = resourceName.charAt(0).toUpperCase() + resourceName.slice(1);
const resourceNameLower = resourceName.toLowerCase();
const resourceNamePlural = resourceNameLower + 's';
const moduleNameLower = moduleName.toLowerCase();

const baseDir = path.join(__dirname, '..');
const srcDir = path.join(baseDir, 'src');
const moduleDir = path.join(srcDir, 'modules', moduleNameLower);
const controllersDir = path.join(moduleDir, 'controllers', resourceNameLower);
const servicesDir = path.join(moduleDir, 'services');
const modelsDir = path.join(srcDir, 'models');
const routesDir = path.join(srcDir, 'routes');
const validatorsDir = path.join(srcDir, 'validators');
const migrationsDir = path.join(srcDir, 'database', 'migrations');

// Parse fields
const fields = fieldsArg
  ? fieldsArg.split(',').map((f) => {
      const [name, type] = f.trim().split(':');
      return { name: name.trim(), type: (type || 'string').trim() };
    })
  : [{ name: 'name', type: 'string' }];

// Helper to get Sequelize data type
const getSequelizeType = (type) => {
  const typeMap = {
    string: 'DataTypes.STRING(255)',
    text: 'DataTypes.TEXT',
    integer: 'DataTypes.INTEGER',
    decimal: 'DataTypes.DECIMAL(10, 2)',
    boolean: 'DataTypes.BOOLEAN',
    date: 'DataTypes.DATE',
    uuid: 'DataTypes.UUID',
    json: 'DataTypes.JSON',
  };
  return typeMap[type.toLowerCase()] || 'DataTypes.STRING(255)';
};

// Helper to get Joi validation type
const getJoiType = (type) => {
  const typeMap = {
    string: 'Joi.string()',
    text: 'Joi.string()',
    integer: 'Joi.number().integer()',
    decimal: 'Joi.number()',
    boolean: 'Joi.boolean()',
    date: 'Joi.date()',
    uuid: 'Joi.string().uuid()',
    json: 'Joi.object()',
  };
  return typeMap[type.toLowerCase()] || 'Joi.string()';
};

// Create directories
const createDirectories = () => {
  [moduleDir, controllersDir, servicesDir, modelsDir, routesDir, validatorsDir, migrationsDir].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

// Generate Model
const generateModel = () => {
  const modelFields = fields
    .map((field) => {
      const seqType = getSequelizeType(field.type);
      return `    ${field.name}: {
      type: ${seqType},
      allowNull: false,
    },`;
    })
    .join('\n');

  return `/**
 * ${ResourceName} model
 * Auto-generated model for ${resourceNameLower}
 */
import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const ${ResourceName} = sequelize.define(
  '${ResourceName}',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
${modelFields}
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'created_at',
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'updated_at',
    },
  },
  {
    tableName: '${resourceNamePlural}',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['created_at'],
      },
    ],
  }
);

export default ${ResourceName};
`;
};

// Generate Service
const generateService = () => {
  const createFields = fields.map((f) => f.name).join(', ');
  const updateFields = fields.map((f) => `    if (${f.name} !== undefined) updateData.${f.name} = ${f.name};`).join('\n');

  return `/**
 * ${ResourceName} service
 * Handles ${resourceNameLower}-related data operations
 */
import { ${ResourceName} } from '../../../models/index.js';
import { NotFoundError } from '../../../utils/errors.js';
import logger from '../../../utils/logger.js';

/**
 * Create a new ${resourceNameLower}
 * @param {Object} ${resourceNameLower}Data - ${ResourceName} data
 * @returns {Promise<Object>} Created ${resourceNameLower}
 */
export const create${ResourceName} = async (${resourceNameLower}Data) => {
  try {
    const { ${createFields} } = ${resourceNameLower}Data;

    const ${resourceNameLower} = await ${ResourceName}.create({
      ${createFields},
    });

    return Promise.resolve(${resourceNameLower});
  } catch (error) {
    logger.error('Create ${resourceNameLower} error:', error);
    return Promise.reject(error);
  }
};

/**
 * Get ${resourceNameLower} by ID
 * @param {string} ${resourceNameLower}Id - ${ResourceName} ID
 * @returns {Promise<Object>} ${ResourceName} object
 */
export const get${ResourceName}ById = async (${resourceNameLower}Id) => {
  try {
    const ${resourceNameLower} = await ${ResourceName}.findByPk(${resourceNameLower}Id);

    if (!${resourceNameLower}) {
      throw new NotFoundError('${ResourceName} not found', '${ResourceName.toUpperCase()}_NOT_FOUND');
    }

    return Promise.resolve(${resourceNameLower});
  } catch (error) {
    logger.error('Get ${resourceNameLower} by ID error:', error);
    return Promise.reject(error);
  }
};

/**
 * Get all ${resourceNamePlural} with pagination
 * @param {Object} options - Query options
 * @param {number} options.page - Page number
 * @param {number} options.limit - Items per page
 * @param {Object} options.where - Sequelize where clause
 * @returns {Promise<Object>} ${ResourceNamePlural} and pagination info
 */
export const get${ResourceNamePlural} = async (options = {}) => {
  try {
    const { page = 1, limit = 10, where = {} } = options;
    const offset = (page - 1) * limit;

    const { count, rows } = await ${ResourceName}.findAndCountAll({
      where,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
    });

    return Promise.resolve({
      ${resourceNamePlural}: rows,
      pagination: {
        page,
        limit,
        total: count,
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    logger.error('Get ${resourceNamePlural} error:', error);
    return Promise.reject(error);
  }
};

/**
 * Update ${resourceNameLower}
 * @param {string} ${resourceNameLower}Id - ${ResourceName} ID
 * @param {Object} updateData - Update data
 * @returns {Promise<Object>} Updated ${resourceNameLower}
 */
export const update${ResourceName} = async (${resourceNameLower}Id, updateData) => {
  try {
    const ${resourceNameLower} = await ${ResourceName}.findByPk(${resourceNameLower}Id);

    if (!${resourceNameLower}) {
      throw new NotFoundError('${ResourceName} not found', '${ResourceName.toUpperCase()}_NOT_FOUND');
    }

    await ${resourceNameLower}.update(updateData);

    return Promise.resolve(${resourceNameLower});
  } catch (error) {
    logger.error('Update ${resourceNameLower} error:', error);
    return Promise.reject(error);
  }
};

/**
 * Delete ${resourceNameLower}
 * @param {string} ${resourceNameLower}Id - ${ResourceName} ID
 * @returns {Promise<void>}
 */
export const delete${ResourceName} = async (${resourceNameLower}Id) => {
  try {
    const ${resourceNameLower} = await ${ResourceName}.findByPk(${resourceNameLower}Id);

    if (!${resourceNameLower}) {
      throw new NotFoundError('${ResourceName} not found', '${ResourceName.toUpperCase()}_NOT_FOUND');
    }

    await ${resourceNameLower}.destroy();
    return Promise.resolve();
  } catch (error) {
    logger.error('Delete ${resourceNameLower} error:', error);
    return Promise.reject(error);
  }
};
`;
};

// Generate Create Controller
const generateCreateController = () => {
  const requiredFields = fields.map((f) => f.name).join(', ');
  const validationChecks = fields
    .map((f) => {
      if (f.type === 'string' || f.type === 'text') {
        return `    if (!${f.name}) {
      return errorResponse(res, '${f.name} is required', 400, 'MISSING_FIELDS', req.requestId);
    }`;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');

  return `/**
 * ${ResourceName} Create Controller
 * Handles ${resourceNameLower} creation
 */
import * as ${resourceNameLower}Service from '../../services/${resourceNameLower}.service.js';
import { successResponse, errorResponse } from '../../../../utils/response.js';
import logger from '../../../../utils/logger.js';

/**
 * Create a new ${resourceNameLower}
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const create${ResourceName} = async (req, res, next) => {
  try {
    const { ${requiredFields} } = req.body;

    // Business logic: Validate required fields
${validationChecks}
    // Call service
    const ${resourceNameLower} = await ${resourceNameLower}Service.create${ResourceName}({
      ${requiredFields},
    });

    logger.info(\`${ResourceName} created: \${${resourceNameLower}.id}\`, { requestId: req.requestId, userId: req.userId });

    return successResponse(res, ${resourceNameLower}, 201, req.requestId);
  } catch (error) {
    logger.error('Create ${resourceNameLower} controller error:', { error: error.message, requestId: req.requestId });
    next(error);
  }
};
`;
};

// Generate Read Controller
const generateReadController = () => {
  return `/**
 * ${ResourceName} Read Controller
 * Handles ${resourceNameLower} retrieval
 */
import * as ${resourceNameLower}Service from '../../services/${resourceNameLower}.service.js';
import { successResponse, paginatedResponse, errorResponse } from '../../../../utils/response.js';
import logger from '../../../../utils/logger.js';

/**
 * Get ${resourceNameLower} by ID
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const get${ResourceName}ById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Call service
    const ${resourceNameLower} = await ${resourceNameLower}Service.get${ResourceName}ById(id);

    logger.info(\`${ResourceName} retrieved: \${id}\`, { requestId: req.requestId });

    return successResponse(res, ${resourceNameLower}, 200, req.requestId);
  } catch (error) {
    logger.error('Get ${resourceNameLower} by ID controller error:', { error: error.message, requestId: req.requestId });
    next(error);
  }
};

/**
 * Get all ${resourceNamePlural} with pagination
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const get${ResourceNamePlural} = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    // Business logic: Validate pagination
    if (page < 1) {
      return errorResponse(res, 'Page must be greater than 0', 400, 'INVALID_PAGE', req.requestId);
    }

    if (limit < 1 || limit > 100) {
      return errorResponse(res, 'Limit must be between 1 and 100', 400, 'INVALID_LIMIT', req.requestId);
    }

    // Call service
    const result = await ${resourceNameLower}Service.get${ResourceNamePlural}({
      page,
      limit,
    });

    logger.info('${ResourceNamePlural} retrieved', { requestId: req.requestId, count: result.${resourceNamePlural}.length });

    return paginatedResponse(res, result.${resourceNamePlural}, result.pagination, req.requestId);
  } catch (error) {
    logger.error('Get ${resourceNamePlural} controller error:', { error: error.message, requestId: req.requestId });
    next(error);
  }
};
`;
};

// Generate Update Controller
const generateUpdateController = () => {
  const updateFields = fields
    .map((f) => `    if (${f.name} !== undefined) updateData.${f.name} = ${f.name};`)
    .join('\n');

  return `/**
 * ${ResourceName} Update Controller
 * Handles ${resourceNameLower} updates
 */
import * as ${resourceNameLower}Service from '../../services/${resourceNameLower}.service.js';
import { successResponse, errorResponse } from '../../../../utils/response.js';
import logger from '../../../../utils/logger.js';

/**
 * Update ${resourceNameLower}
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const update${ResourceName} = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { ${fields.map((f) => f.name).join(', ')} } = req.body;

    // Prepare update data
    const updateData = {};
${updateFields}
    // Business logic: Ensure at least one field to update
    if (Object.keys(updateData).length === 0) {
      return errorResponse(res, 'No fields to update', 400, 'NO_UPDATE_FIELDS', req.requestId);
    }

    // Call service
    const ${resourceNameLower} = await ${resourceNameLower}Service.update${ResourceName}(id, updateData);

    logger.info(\`${ResourceName} updated: \${id}\`, { requestId: req.requestId, userId: req.userId });

    return successResponse(res, ${resourceNameLower}, 200, req.requestId);
  } catch (error) {
    logger.error('Update ${resourceNameLower} controller error:', { error: error.message, requestId: req.requestId });
    next(error);
  }
};
`;
};

// Generate Delete Controller
const generateDeleteController = () => {
  return `/**
 * ${ResourceName} Delete Controller
 * Handles ${resourceNameLower} deletion
 */
import * as ${resourceNameLower}Service from '../../services/${resourceNameLower}.service.js';
import { successResponse } from '../../../../utils/response.js';
import logger from '../../../../utils/logger.js';

/**
 * Delete ${resourceNameLower}
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const delete${ResourceName} = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Call service
    await ${resourceNameLower}Service.delete${ResourceName}(id);

    logger.info(\`${ResourceName} deleted: \${id}\`, { requestId: req.requestId, userId: req.userId });

    return successResponse(res, { message: '${ResourceName} deleted successfully' }, 200, req.requestId);
  } catch (error) {
    logger.error('Delete ${resourceNameLower} controller error:', { error: error.message, requestId: req.requestId });
    next(error);
  }
};
`;
};

// Generate Validator
const generateValidator = () => {
  const createFields = fields
    .map((f) => {
      const joiType = getJoiType(f.type);
      if (f.type === 'string' || f.type === 'text') {
        return `  ${f.name}: ${joiType}.min(1).max(255).required().messages({
    'string.min': '${f.name} must be at least 1 character long',
    'string.max': '${f.name} must not exceed 255 characters',
    'any.required': '${f.name} is required',
  }),`;
      } else if (f.type === 'integer' || f.type === 'decimal') {
        return `  ${f.name}: ${joiType}.required().messages({
    'any.required': '${f.name} is required',
  }),`;
      } else {
        return `  ${f.name}: ${joiType}.required().messages({
    'any.required': '${f.name} is required',
  }),`;
      }
    })
    .join('\n');

  const updateFields = fields
    .map((f) => {
      const joiType = getJoiType(f.type);
      if (f.type === 'string' || f.type === 'text') {
        return `  ${f.name}: ${joiType}.min(1).max(255).messages({
    'string.min': '${f.name} must be at least 1 character long',
    'string.max': '${f.name} must not exceed 255 characters',
  }),`;
      } else {
        return `  ${f.name}: ${joiType},`;
      }
    })
    .join('\n');

  return `/**
 * ${ResourceName} validation schemas using Joi
 */
import Joi from 'joi';

/**
 * Create ${resourceNameLower} validation schema
 */
export const create${ResourceName}Schema = Joi.object({
${createFields}
});

/**
 * Update ${resourceNameLower} validation schema
 */
export const update${ResourceName}Schema = Joi.object({
${updateFields}
});

/**
 * Query parameters validation schema
 */
export const ${resourceNameLower}QuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().max(255).allow(''),
  sortBy: Joi.string().valid('createdAt', 'updatedAt').default('createdAt'),
  sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
});
`;
};

// Generate Routes
const generateRoutes = () => {
  return `/**
 * ${ResourceName} routes
 * Handles ${resourceNameLower} endpoints
 */
import express from 'express';
import * as ${resourceNameLower}CreateController from '../modules/${moduleNameLower}/controllers/${resourceNameLower}/create.controller.js';
import * as ${resourceNameLower}ReadController from '../modules/${moduleNameLower}/controllers/${resourceNameLower}/read.controller.js';
import * as ${resourceNameLower}UpdateController from '../modules/${moduleNameLower}/controllers/${resourceNameLower}/update.controller.js';
import * as ${resourceNameLower}DeleteController from '../modules/${moduleNameLower}/controllers/${resourceNameLower}/delete.controller.js';
import { validate } from '../middleware/validator.js';
import {
  create${ResourceName}Schema,
  update${ResourceName}Schema,
  ${resourceNameLower}QuerySchema,
} from '../validators/${resourceNameLower}.validator.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/v1/${resourceNamePlural}:
 *   get:
 *     summary: Get all ${resourceNamePlural}
 *     tags: [${ResourceNamePlural}]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: ${ResourceNamePlural} retrieved successfully
 */
router.get(
  '/',
  authenticate,
  validate(${resourceNameLower}QuerySchema, 'query'),
  ${resourceNameLower}ReadController.get${ResourceNamePlural}
);

/**
 * @swagger
 * /api/v1/${resourceNamePlural}/{id}:
 *   get:
 *     summary: Get ${resourceNameLower} by ID
 *     tags: [${ResourceNamePlural}]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: ${ResourceName} retrieved successfully
 */
router.get('/:id', authenticate, ${resourceNameLower}ReadController.get${ResourceName}ById);

/**
 * @swagger
 * /api/v1/${resourceNamePlural}:
 *   post:
 *     summary: Create a new ${resourceNameLower}
 *     tags: [${ResourceNamePlural}]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ${fields[0]?.name || 'name'}
 *             properties:
${fields.map((f) => ` *               ${f.name}:
 *                 type: ${f.type === 'integer' || f.type === 'decimal' ? 'number' : f.type === 'boolean' ? 'boolean' : 'string'}`).join('\n')}
 *     responses:
 *       201:
 *         description: ${ResourceName} created successfully
 */
router.post(
  '/',
  authenticate,
  validate(create${ResourceName}Schema),
  ${resourceNameLower}CreateController.create${ResourceName}
);

/**
 * @swagger
 * /api/v1/${resourceNamePlural}/{id}:
 *   put:
 *     summary: Update ${resourceNameLower}
 *     tags: [${ResourceNamePlural}]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
${fields.map((f) => ` *               ${f.name}:
 *                 type: ${f.type === 'integer' || f.type === 'decimal' ? 'number' : f.type === 'boolean' ? 'boolean' : 'string'}`).join('\n')}
 *     responses:
 *       200:
 *         description: ${ResourceName} updated successfully
 */
router.put(
  '/:id',
  authenticate,
  validate(update${ResourceName}Schema),
  ${resourceNameLower}UpdateController.update${ResourceName}
);

/**
 * @swagger
 * /api/v1/${resourceNamePlural}/{id}:
 *   delete:
 *     summary: Delete ${resourceNameLower}
 *     tags: [${ResourceNamePlural}]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: ${ResourceName} deleted successfully
 */
router.delete('/:id', authenticate, ${resourceNameLower}DeleteController.delete${ResourceName});

export default router;
`;
};

// Generate Migration
const generateMigration = () => {
  const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];
  const migrationName = `${timestamp}-create-${resourceNamePlural}`;
  const migrationFile = path.join(migrationsDir, `${migrationName}.js`);

  const tableFields = fields
    .map((f) => {
      const seqType = getSequelizeType(f.type);
      let fieldDef = `      ${f.name}: {
        type: Sequelize.${seqType.replace('DataTypes.', '')}`;
      
      if (f.type === 'uuid') {
        fieldDef += `,
        defaultValue: Sequelize.UUIDV4`;
      } else if (f.type === 'boolean') {
        fieldDef += `,
        defaultValue: true`;
      }
      
      fieldDef += `,
        allowNull: false,
      },`;
      return fieldDef;
    })
    .join('\n');

  return {
    filename: `${migrationName}.js`,
    content: `/**
 * Migration: Create ${resourceNamePlural} table
 */
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('${resourceNamePlural}', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
${tableFields}
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('${resourceNamePlural}', ['created_at'], {
      name: '${resourceNamePlural}_created_at_idx',
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('${resourceNamePlural}');
  }
};
`,
  };
};

// Update models/index.js
const updateModelsIndex = () => {
  const modelsIndexPath = path.join(modelsDir, 'index.js');
  let content = fs.readFileSync(modelsIndexPath, 'utf8');

  // Add import if not exists
  if (!content.includes(`import ${ResourceName} from './${ResourceName}.js'`)) {
    const importMatch = content.match(/(import .+ from '\.\/.+\.js';)/);
    if (importMatch) {
      content = content.replace(
        importMatch[0],
        `${importMatch[0]}\nimport ${ResourceName} from './${ResourceName}.js';`
      );
    }
  }

  // Add to exports if not exists
  if (!content.includes(`${ResourceName}`)) {
    const exportMatch = content.match(/export \{ ([^}]+) \};/);
    if (exportMatch) {
      content = content.replace(exportMatch[0], `export { ${exportMatch[1]}, ${ResourceName} };`);
    }
  }

  fs.writeFileSync(modelsIndexPath, content);
};

// Update routes/index.js
const updateRoutesIndex = () => {
  const routesIndexPath = path.join(routesDir, 'index.js');
  let content = fs.readFileSync(routesIndexPath, 'utf8');

  // Add import if not exists
  const importName = `${resourceNameLower}Routes`;
  if (!content.includes(`import ${importName}`)) {
    const importMatch = content.match(/(import .+Routes from '\.\/.+\.routes\.js';)/);
    if (importMatch) {
      content = content.replace(
        importMatch[0],
        `${importMatch[0]}\nimport ${importName} from './${resourceNameLower}.routes.js';`
      );
    }
  }

  // Add route if not exists
  if (!content.includes(`/${resourceNamePlural}`)) {
    const routeMatch = content.match(/(router\.use\(`\/\$\{apiVersion\}\/.+`, .+Routes\);)/);
    if (routeMatch) {
      content = content.replace(
        routeMatch[0],
        `${routeMatch[0]}\nrouter.use(\`/\${apiVersion}/${resourceNamePlural}\`, ${importName});`
      );
    }
  }

  fs.writeFileSync(routesIndexPath, content);
};

// Main execution
console.log(`\n🚀 Generating ${ResourceName} module in ${moduleNameLower}...\n`);

try {
  // Create directories
  createDirectories();

  // Generate files
  console.log('📁 Creating directories...');
  console.log('✓ Module structure created');

  console.log('\n📝 Generating files...');

  // Model
  const modelContent = generateModel();
  const modelPath = path.join(modelsDir, `${ResourceName}.js`);
  fs.writeFileSync(modelPath, modelContent);
  console.log(`✓ Model: ${modelPath}`);

  // Service
  const serviceContent = generateService();
  const servicePath = path.join(servicesDir, `${resourceNameLower}.service.js`);
  fs.writeFileSync(servicePath, serviceContent);
  console.log(`✓ Service: ${servicePath}`);

  // Controllers
  const createControllerContent = generateCreateController();
  const createControllerPath = path.join(controllersDir, 'create.controller.js');
  fs.writeFileSync(createControllerPath, createControllerContent);
  console.log(`✓ Controller: ${createControllerPath}`);

  const readControllerContent = generateReadController();
  const readControllerPath = path.join(controllersDir, 'read.controller.js');
  fs.writeFileSync(readControllerPath, readControllerContent);
  console.log(`✓ Controller: ${readControllerPath}`);

  const updateControllerContent = generateUpdateController();
  const updateControllerPath = path.join(controllersDir, 'update.controller.js');
  fs.writeFileSync(updateControllerPath, updateControllerContent);
  console.log(`✓ Controller: ${updateControllerPath}`);

  const deleteControllerContent = generateDeleteController();
  const deleteControllerPath = path.join(controllersDir, 'delete.controller.js');
  fs.writeFileSync(deleteControllerPath, deleteControllerContent);
  console.log(`✓ Controller: ${deleteControllerPath}`);

  // Validator
  const validatorContent = generateValidator();
  const validatorPath = path.join(validatorsDir, `${resourceNameLower}.validator.js`);
  fs.writeFileSync(validatorPath, validatorContent);
  console.log(`✓ Validator: ${validatorPath}`);

  // Routes
  const routesContent = generateRoutes();
  const routesPath = path.join(routesDir, `${resourceNameLower}.routes.js`);
  fs.writeFileSync(routesPath, routesContent);
  console.log(`✓ Routes: ${routesPath}`);

  // Migration
  const migration = generateMigration();
  const migrationPath = path.join(migrationsDir, migration.filename);
  fs.writeFileSync(migrationPath, migration.content);
  console.log(`✓ Migration: ${migrationPath}`);

  // Update index files
  console.log('\n🔗 Updating index files...');
  updateModelsIndex();
  console.log('✓ Updated src/models/index.js');
  updateRoutesIndex();
  console.log('✓ Updated src/routes/index.js');

  console.log(`\n✅ ${ResourceName} module generated successfully!\n`);
  console.log('📋 Next steps:');
  console.log('  1. Review the generated files');
  console.log('  2. Run migration: npm run migrate');
  console.log('  3. Test the endpoints');
  console.log('  4. Add any custom business logic to controllers\n');
} catch (error) {
  console.error('\n❌ Error generating module:', error.message);
  console.error(error.stack);
  process.exit(1);
}
