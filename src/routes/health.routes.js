/**
 * Health check & maintenance routes
 */
import express from 'express';
import { sequelize } from '../config/database.js';
import { errorResponse, successResponse } from '../utils/response.js';
import logger from '../utils/logger.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import db from '../models/index.js';
import { parseMigrationOutput, parseSeederOutput } from '../utils/migration.util.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read app version
const packageJsonPath = path.resolve(__dirname, '../../package.json');
const { version } = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

// ======================================================
// Helper: Run migration command (centralized)
// ======================================================
const runMigrationCommand = (command, res) => {
  exec(command, { maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
    if (error) {
      logger.error('Migration failed', { error, stderr });

      return res.status(500).json({
        success: false,
        message: 'Migration failed',
        error: error.message,
        details: stderr || null,
      });
    }

    const parsed = parseMigrationOutput(stdout);

    return res.status(200).json({
      success: true,
      message: 'Migration completed',
      schema: process.env.DB_SCHEMA || 'public',
      summary: parsed.summary,
      details: parsed.details,
      logs: {
        raw: parsed.raw,
      },
    });
  });
};

// ======================================================
// Helper: Run seeder command (centralized)
// ======================================================
const runSeederCommand = (command, res) => {
  exec(command, { maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
    if (error) {
      logger.error('Seeder failed', { error, stderr });

      return res.status(500).json({
        success: false,
        message: 'Seeder failed',
        error: error.message,
        details: stderr || null,
      });
    }

    const parsed = parseSeederOutput(stdout);

    return res.status(200).json({
      success: true,
      message: 'Seeder completed',
      schema: process.env.DB_SCHEMA || 'public',
      logs: {
        raw: parsed.raw,
      },
      summary: parsed.summary,
      details: parsed.details,
    });
  });
};

//#region [Health Check]
/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is healthy
 *       503:
 *         description: Service is unhealthy
 */
router.get('/', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV || 'development',
      version: version || '1.0.0',
      services: {
        database: 'unknown',
      },
    };

    try {
      await sequelize.authenticate();
      health.services.database = 'connected';
    } catch (error) {
      health.status = 'unhealthy';
      health.services.database = 'disconnected';
      logger.error('Database health check failed:', error);

      return res.status(503).json({
        success: false,
        data: health,
        error: {
          message: 'Database connection failed',
          code: 'DB_CONNECTION_FAILED',
        },
      });
    }

    return successResponse(res, health, health.status === 'healthy' ? 200 : 503, req.requestId, req);
  } catch (error) {
    logger.error('Health check error:', error);
    return res.status(503).json({
      success: false,
      message: 'Health check failed',
    });
  }
});
//#endregion

//#region [Database Connection Check]
/**
 * @swagger
 * /api/health/check-db-connection:
 *   get:
 *     summary: Check database connectivity
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Database connected
 *       500:
 *         description: Database connection failed
 */
router.get('/check-db-connection', async (req, res) => {
  try {
    await db.sequelize.authenticate();
    return successResponse(
      res,
      `Database connected (${db.sequelize.config.database})`,
      200,
      req.requestId
    );
  } catch (err) {
    logger.error(err);
    return errorResponse(res, `Database connection failed: ${err.message}`, 500, 'DB_CONNECTION_FAILED', req.requestId, req);
  }
});
//#endregion

//#region [Run Migration]
/**
 * @swagger
 * /api/health/run-migration:
 *   get:
 *     summary: Run database migrations
 *     tags: [Migrations]
 *     description: Runs `npm run migrate`
 *     responses:
 *       200:
 *         description: Migration executed successfully
 *       403:
 *         description: HTTP migrations disabled
 *       500:
 *         description: Migration failed
 */
router.get('/run-migration', (req, res) => {
  runMigrationCommand('npm run migrate', res);
});
//#endregion

//#region [Undo Migration]
/**
 * @swagger
 * /api/health/undo-migration:
 *   get:
 *     summary: Undo last database migration
 *     tags: [Migrations]
 *     description: Runs `npm run migrate:undo`
 *     responses:
 *       200:
 *         description: Migration undone successfully
 *       403:
 *         description: HTTP migrations disabled
 *       500:
 *         description: Migration undo failed
 */
router.get('/undo-migration', (req, res) => {
  runMigrationCommand('npm run migrate:undo', res);
});
//#endregion

//#region [Undo All Migrations]
/**
 * @swagger
 * /api/health/undo-all-migration:
 *   get:
 *     summary: Undo all database migrations
 *     tags: [Migrations]
 *     description: Runs `npm run migrate:undo:all`
 *     responses:
 *       200:
 *         description: All migrations undone
 *       403:
 *         description: HTTP migrations disabled
 *       500:
 *         description: Migration undo failed
 */
router.get('/undo-all-migration', (req, res) => {
  runMigrationCommand('npm run migrate:undo:all', res);
});
//#endregion

//#region [Run Seeder]
/**
 * @swagger
 * /api/health/run-seeder:
 *   get:
 *     summary: Run database seeders
 *     tags: [Seeders]
 *     description: Runs `npm run seed`
 *     responses:
 *       200:
 *         description: Seeder executed successfully
 *       500:
 *         description: Seeder failed
 */
router.get('/run-seeder', (req, res) => {
  runSeederCommand('npm run seed', res);
});
//#endregion

//#region [Undo Seeder]
/**
 * @swagger
 * /api/health/undo-seeder:
 *   get:
 *     summary: Undo last database seeder
 *     tags: [Seeders]
 *     description: Runs `npm run seed:undo` (undo last executed seeder)
 *     responses:
 *       200:
 *         description: Seeder undone successfully
 *       500:
 *         description: Seeder undo failed
 */
router.get('/undo-seeder', (req, res) => {
  runSeederCommand('npm run seed:undo', res);
});
//#endregion

//#region [Undo All Seeders]
/**
 * @swagger
 * /api/health/undo-all-seeder:
 *   get:
 *     summary: Undo all database seeders
 *     tags: [Seeders]
 *     description: Runs `npm run seed:undo:all` (undoes all seeders)
 *     responses:
 *       200:
 *         description: All seeders undone
 *       500:
 *         description: Seeder undo failed
 */
router.get('/undo-all-seeder', (req, res) => {
  runSeederCommand('npm run seed:undo:all', res);
});
//#endregion

export default router;
