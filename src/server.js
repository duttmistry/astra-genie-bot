/**
 * Main server file
 * Initializes Express application and starts the server
 */
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
// import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { sequelize } from './config/database.js';
import logger from './utils/logger.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize Express app
const app = express();

// Materialized view refresh crons (service + audit log)
import './modules/materialized-view/crons/refresh-astra-report.cron.js';
import './modules/materialized-view/crons/refresh-sample-and-promo-report.cron.js';
import './modules/materialized-view/crons/refresh-chemist-masters-report.cron.js';
import './modules/materialized-view/crons/refresh-daily-call-detail-report.cron.js';
import './modules/materialized-view/crons/refresh-call-and-rcpa-status-report.cron.js';

// GBQ S3 data sync cron
import './modules/gbq-s3-data-sync/crons/uploadDeltaDataGbq.crons.js';
import './modules/gbq-s3-data-sync/crons/gbqS3Import.cron.js';

import { startMvGbqTrigger8MinCron } from './modules/materialized-view/crons/mv-gbq-trigger-8min.cron.js';
import { replayPendingJobs, shutdownWorkers } from './services/export-queue.service.js';
import { initializeCronJob as initializeExpireSlowReportsCron } from './modules/cron-jobs/crons/expire-slow-reports.cron.js';
import {
  initializeCronJob as initializeReportScheduleCron,
  getCronJobStatus as getReportScheduleCronStatus,
} from './modules/cron-jobs/crons/report-schedule.cron.js';

// Trust proxy (for rate limiting behind reverse proxy)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
const corsOptions = {
  origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

// Compression middleware
app.use(compression());

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request ID middleware
app.use(requestIdMiddleware);

// Rate limiting
// const limiter = rateLimit({
//   windowMs: env.RATE_LIMIT_WINDOW_MS,
//   max: env.RATE_LIMIT_MAX_REQUESTS,
//   message: {
//     success: false,
//     error: {
//       message: 'Too many requests from this IP, please try again later.',
//       code: 'RATE_LIMIT_EXCEEDED',
//     },
//   },
//   standardHeaders: true,
//   legacyHeaders: false,
// });
// app.use('/api/', limiter);

// Serve static files (uploads)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Public endpoint for Swagger UI
app.get('/', (req, res) => {
  res.redirect('/api-docs');
});

// API routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Route not found',
      code: 'NOT_FOUND',
    },
    requestId: req.requestId,
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Database connection and server startup
const startServer = async () => {
  try {
    // Test database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    // Sync models (only in development - use migrations in production)
    if (env.NODE_ENV === 'development') {
      // Optionally sync models - migrations should be used in production
      // await sequelize.sync({ alter: false });
    }

    // Replay pending export jobs for crash recovery
    try {
      await replayPendingJobs();
      logger.info('Export queue replay completed');
    } catch (error) {
      logger.error('Failed to replay pending export jobs', {
        error: error.message,
        stack: error.stack,
      });
      // Don't fail server startup if replay fails, but log it
    }

    // Initialize slow report expiration cron job
    try {
      await initializeExpireSlowReportsCron();
      logger.info('Slow report expiration cron job initialized');
    } catch (error) {
      logger.error('Failed to initialize slow report expiration cron job', {
        error: error.message,
        stack: error.stack,
      });
      // Don't fail server startup if cron initialization fails, but log it
    }

    // Initialize report schedule processing cron job
    try {
      await initializeReportScheduleCron();
      logger.info('Report schedule cron job initialized');
      try {
        const status = getReportScheduleCronStatus();
        logger.info('Report schedule cron status', status);
      } catch (err) {
        logger.warn('Failed to get report schedule cron status', { error: err.message });
      }
    } catch (error) {
      logger.error('Failed to initialize report schedule cron job', {
        error: error.message,
        stack: error.stack,
      });
      // Continue startup even on failure
    }

    // MV GBQ trigger: tick every 1 min; interval and enabled from site_settings each tick
    try {
      await startMvGbqTrigger8MinCron();
      logger.info('MV GBQ trigger cron started', {
        cron_schedule: '*/1 * * * *',
        message:
          'mv_gbq_trigger_interval_minutes and mv_gbq_trigger_cron_enabled read from site_settings each tick',
      });
    } catch (error) {
      logger.error('Failed to start MV GBQ trigger cron', {
        error: error.message,
        stack: error.stack,
        cron_schedule: '*/1 * * * *',
      });
    }

    // Start server
    const server = app.listen(env.PORT, () => {
      logger.info(`Server running on port ${env.PORT}`, {
        environment: env.NODE_ENV,
        apiVersion: env.API_VERSION,
      });
      logger.info(`API Documentation available at http://localhost:${env.PORT}/api-docs`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('Shutting down server...');
      server.close(async () => {
        logger.info('HTTP server closed');

        // Shutdown export workers
        try {
          await shutdownWorkers();
        } catch (error) {
          logger.error('Error shutting down workers', { error: error.message });
        }

        await sequelize.close();
        logger.info('Database connection closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();

export default app;
