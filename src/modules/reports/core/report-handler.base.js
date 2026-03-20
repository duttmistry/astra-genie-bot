/**
 * Base Report Handler
 *
 * Provides common functionality for all report types:
 * - Role/hierarchy resolution
 * - Export job enqueueing
 * - Job status polling
 * - FAST/SLOW path handling
 *
 * All report-specific handlers should extend or use this base handler.
 */

import logger from '../../../utils/logger.js';
import * as astraReportService from '../services/astra-report.service.js';
import {
  enqueueExportJob,
  getJobStatus,
  setJobTypeAndReportKey,
  createCachedExportJob,
} from '../../../services/export-queue.service.js';
import { handleRequestCachingOnEnqueue } from '../../../services/request-cache.service.js';
import {
  EXPORT_JOB_TIMEOUT_MS,
  EXPORT_JOB_POLL_INTERVAL_MS,
  DEFAULT_ROUTE_VERSION,
  JOB_TYPES,
} from '../../../config/export.config.js';

/**
 * Resolve user role and hierarchy, optionally scoped by month (time_key in pc_hierarchy).
 * Handles both admin and regular users with proper error handling.
 *
 * @param {string} email - User email
 * @param {string|null} [monthFilter] - Optional month filter (e.g. current_month, last_month, rolling_quarter). When provided, hierarchy is filtered by time_key.
 * @returns {Promise<{role: string, hierarchy: Object, isAdmin: boolean}>}
 */
export const resolveUserRoleAndHierarchy = async (email, monthFilter = null) => {
  let role;
  let hierarchy;
  let isAdmin = false;

  try {
    // Check if user is admin (returns null if not admin, does not throw)
    const adminResult = await astraReportService.getAdminPositionFromEmail(email);

    if (adminResult) {
      // User is admin
      role = adminResult.role;
      hierarchy = { ...adminResult };
      delete hierarchy.role;
      isAdmin = role === 'ADMIN';
      logger.info('Admin user detected', {
        email,
        role,
      });
    } else {
      // User is not admin, fetch normal user role/hierarchy (scoped by month when provided)
      const userResult = await astraReportService.getPositionFromEmail(email, monthFilter);
      role = userResult.role;
      hierarchy = { ...userResult };
      delete hierarchy.role;
      isAdmin = false;
      logger.info('Regular user detected', {
        email,
        role,
      });
    }
  } catch (error) {
    // Handle hierarchy-related errors with user-friendly messages
    if (
      error.message.includes('not found in the system hierarchy') ||
      error.message.includes('Unable to identify the role') ||
      error.message.includes('contact your administrator')
    ) {
      logger.info('User hierarchy error', {
        email,
        error: error.message,
        errorType: 'USER_HIERARCHY_ERROR',
      });
      throw error; // Re-throw user-friendly error as-is
    }

    // Handle database errors
    if (error.message.includes('Database connection error')) {
      logger.info('Database error', {
        email,
        error: error.message,
        errorType: 'DATABASE_ERROR',
      });
      throw new Error(
        'Unable to verify user permissions due to database connection issue. Please try again later.'
      );
    }

    // Handle any other unexpected errors
    logger.error('Unexpected error while resolving user role/hierarchy', {
      email,
      error: error.message,
      stack: error.stack,
      errorType: 'UNEXPECTED_ERROR',
    });
    logger.info('Unexpected error occurred while processing report request', {
      email,
      errorType: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred while verifying user permissions',
    });
    throw new Error(
      'An unexpected error occurred while processing your request. Please try again later.'
    );
  }

  return { role, hierarchy, isAdmin };
};

/**
 * Poll job status until completion, timeout, or failure
 *
 * @param {string} jobId - Job ID to poll
 * @param {string} email - User email (for logging)
 * @param {number} requestStart - Request start timestamp
 * @param {string} reportKey - Report key (for logging)
 * @returns {Promise<{status: string, jobStatus: Object|null}>}
 */
export const pollJobStatus = async (jobId, email, requestStart, reportKey) => {
  let jobStatus = null;

  while (Date.now() - requestStart < EXPORT_JOB_TIMEOUT_MS) {
    jobStatus = await getJobStatus(jobId);

    if (!jobStatus) {
      logger.info('Export job not found during polling', {
        jobId,
        email,
        reportKey,
        errorType: 'JOB_NOT_FOUND',
        message: 'The export job was not found in the system',
      });
      throw new Error(
        'Export job not found. The job may have been deleted or expired. Please try generating a new report.'
      );
    }

    if (jobStatus.status === 'completed') {
      return { status: 'completed', jobStatus };
    }

    if (jobStatus.status === 'failed') {
      const errorMessage = jobStatus.error_message || 'Export job failed due to an unknown error';
      const isMaxRecordsError =
        errorMessage.includes('more than') && errorMessage.includes('records');
      logger.info('Export job failed during processing', {
        jobId,
        email,
        reportKey,
        errorMessage,
        errorType: isMaxRecordsError ? 'MAX_RECORDS_EXCEEDED' : 'EXPORT_JOB_FAILED',
      });
      if (isMaxRecordsError) {
        throw new Error(errorMessage);
      }
      throw new Error(
        `Export job failed: ${errorMessage}. Please check the error details and try again. If the problem persists, contact support.`
      );
    }

    // Job still processing, wait before checking again
    await new Promise((resolve) => setTimeout(resolve, EXPORT_JOB_POLL_INTERVAL_MS));
  }

  return { status: 'timeout', jobStatus };
};

/**
 * Execute a report using the export job queue system
 * This is the main entry point for all report types
 *
 * @param {Object} params
 * @param {string} params.email - User email
 * @param {Object} params.filters - Query filters
 * @param {string} params.reportKey - Report key identifier
 * @param {string} [params.routeVersion] - Route version (default: 'v4')
 * @returns {Promise<Object>} Report execution result
 */
export const executeReportWithQueue = async ({
  email,
  filters = {},
  reportKey,
  routeVersion = DEFAULT_ROUTE_VERSION,
  role: providedRole,
  hierarchy: providedHierarchy,
  isAdmin: providedIsAdmin,
}) => {
  const requestStart = Date.now();

  if (!email) {
    throw new Error('Email is required to fetch report data');
  }

  if (!reportKey) {
    throw new Error('Report key is required');
  }

  // Extract month from filters if provided (for logging)
  const month = filters.month || filters.MONTH || null;

  /* -------------------------------------------------
     1️⃣ Resolve role & hierarchy (ADMIN or GBQ)
     We need to determine role BEFORE enqueueing to route to correct priority queue.
     If role/hierarchy/isAdmin are provided (from controller), reuse them to avoid
     duplicate DB lookups.
  ------------------------------------------------- */

  let role = providedRole;
  let hierarchy = providedHierarchy;
  let isAdmin = providedIsAdmin;

  if (!role || !hierarchy || typeof isAdmin !== 'boolean') {
    const monthFilter =
      filters?.month != null && String(filters.month).trim() !== ''
        ? String(filters.month).trim().toLowerCase()
        : null;
    const resolved = await resolveUserRoleAndHierarchy(email, monthFilter);
    role = resolved.role;
    hierarchy = resolved.hierarchy;
    isAdmin = resolved.isAdmin;
  }

  /* -------------------------------------------------
     2️⃣ Request-level caching (duplicate detection)
     AFTER role resolution and BEFORE enqueueing export job
  ------------------------------------------------- */

  const cacheResult = await handleRequestCachingOnEnqueue({
    email,
    reportKey,
    filters,
    isAdmin,
  });

  // If cacheResult is returned, this is a cache HIT and we must NOT enqueue a new job
  if (cacheResult?.fromCache) {
    const cachedJobId = await createCachedExportJob({
      email,
      reportKey,
      filters,
      isAdmin,
      sharepointUrl: cacheResult.sharepoint_url || null,
      filename: cacheResult.filename || null,
    });

    logger.info('Request served from cached_requests without enqueuing new export job', {
      email,
      reportKey,
      isAdmin,
      cachedJobId,
    });

    return {
      fileName: cacheResult.filename || null,
      sharepointUrl: cacheResult.sharepoint_url || null,
      file_path: null,
      is_data_available: true,
      job_id: cachedJobId,
      status: 'completed',
      executionType: 'CACHE',
    };
  }

  /* -------------------------------------------------
     3️⃣ Enqueue export job with role information
  ------------------------------------------------- */

  const userId = email; // Use email as userId
  const payload = {
    email,
    month,
    filters,
    userId: userId || email,
    requestStart, // for timing/tracing end-to-end
    routeVersion,
    isAdmin, // Pass role info for priority queue routing
    reportKey,
    role,
    hierarchy,
  };

  const jobId = await enqueueExportJob(payload);

  const elapsedMs = Date.now() - requestStart;

  logger.info(
    `[EXPORT_TIMING][${reportKey.toUpperCase()}][${routeVersion.toUpperCase()}] Request received and job enqueued`,
    {
      jobId,
      email,
      month,
      reportKey,
      enqueueTimeMs: elapsedMs,
    }
  );

  /* -------------------------------------------------
     4️⃣ Poll job status until completion or timeout
  ------------------------------------------------- */

  const pollResult = await pollJobStatus(jobId, email, requestStart, reportKey);

  if (pollResult.status === 'completed') {
    // Job completed! Return file/SharePoint URL details
    const totalTime = Date.now() - requestStart;
    const jobStatus = pollResult.jobStatus;

    logger.info(
      `[EXPORT_TIMING][${reportKey.toUpperCase()}][${routeVersion.toUpperCase()}] Job completed within timeout`,
      {
        jobId,
        totalTimeMs: totalTime,
        sharepointUrl: jobStatus.sharepoint_url,
        filePath: jobStatus.file_path,
      }
    );

    // Mark job as FAST
    await setJobTypeAndReportKey(jobId, JOB_TYPES.FAST, reportKey);

    return {
      fileName: jobStatus.file_name || null,
      sharepointUrl: jobStatus.sharepoint_url || null,
      file_path: jobStatus.file_path || null,
      is_data_available: jobStatus.is_data_available || false,
      job_id: jobId,
      status: 'completed',
    };
  }

  /* -------------------------------------------------
     5️⃣ Timeout reached, return job_id for async checking (SLOW path)
  ------------------------------------------------- */

  const totalTime = Date.now() - requestStart;
  const jobStatus = pollResult.jobStatus;

  logger.info(
    `[EXPORT_TIMING][${reportKey.toUpperCase()}][${routeVersion.toUpperCase()}] Timeout reached, returning job_id`,
    {
      jobId,
      totalTimeMs: totalTime,
      currentStatus: jobStatus?.status || 'unknown',
      reportKey,
    }
  );

  // Mark job as SLOW
  const pending_report = true;
  await setJobTypeAndReportKey(jobId, JOB_TYPES.SLOW, reportKey, pending_report);

  // Get latest job status to check if is_data_available has been set
  const latestJobStatus = await getJobStatus(jobId);

  return {
    job_id: jobId,
    status: jobStatus?.status || 'queued',
    is_data_available: latestJobStatus?.is_data_available || false,
    message: 'Export job is still processing. Use the job_id to check status.',
  };
};
