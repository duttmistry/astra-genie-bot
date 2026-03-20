/**
 * Routes index
 * Combines all route modules
 */
import express from 'express';
import { env } from '../config/env.js';
import reportsRoutes from './reports.routes.js';
import materializedViewRoutes from './materialized-view.routes.js';
import siteSettingsRoutes from './site-settings.routes.js';
import healthRoutes from './health.routes.js';
import roleValidationRoutes from './role-validation.routes.js';
import exportJobRoutes from './export-job.routes.js';
import cronRoutes from './cron-jobs.routes.js';
import defaultFiltersRoutes from './default-filters.routes.js';
import filterRoutes from './filter.routes.js';
import s3DownloadRoutes from './s3-download.routes.js';
import scheduleRoutes from './schedule.routes.js';
import gbqDeltaSyncRoutes from './gbq-delta-sync.routes.js';

const router = express.Router();
const apiVersion = env.API_VERSION;

// Health check (no versioning)
router.use('/health', healthRoutes);

// API routes with versioning
router.use(`/${apiVersion}/reports`, reportsRoutes);

router.use(`/${apiVersion}/mv`, materializedViewRoutes);

router.use(`/${apiVersion}/site-settings`, siteSettingsRoutes);

router.use(`/${apiVersion}/user-validation`, roleValidationRoutes);

router.use(`/${apiVersion}/export-jobs`, exportJobRoutes);

router.use(`/${apiVersion}/cron`, cronRoutes);

// Default filters routes (no versioning per requirement)
router.use('/filters', defaultFiltersRoutes);
// Filter options by field_name (SM, RSM, ASM, TM, CLUSTER, DIVISION)
router.use(`/${apiVersion}/filters`, filterRoutes);

// S3 file download
router.use(`/${apiVersion}/s3-download`, s3DownloadRoutes);

// Report schedules (create, update, fetch, disable, delete)
router.use(`/${apiVersion}/schedules`, scheduleRoutes);

// GBQ Delta Sync trigger
router.use(`/${apiVersion}/gbq-app-s3-sync`, gbqDeltaSyncRoutes);

export default router;
