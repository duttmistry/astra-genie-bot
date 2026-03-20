/**
 * Reports Read Controller
 * Handles report listing and retrieval operations
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as astraReportService from '../services/astra-report.service.js';
import * as reportsService from '../services/reports.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';
import { getAuditEvent } from '../../../config/audit-events.config.js';
import { getSiteSettings } from '../services/site-settings.service.js';
import moment from 'moment';
import { sanitizeEmailHeader } from '../../../utils/email.util.js';
import { isValidUuid } from '../../../utils/validation.util.js';

/**
 * Validate email header at controller level (same reference as executeReport).
 * Sanitizes and supports both 'email' and 'user_email'.
 * Returns { email } on success, or { errorResponse } when email is empty or invalid (response already sent).
 */
const validateEmailHeaderAtController = (req, res) => {
  if (req.headers.email) {
    req.headers.email = sanitizeEmailHeader(req.headers.email);
  }
  if (req.headers.user_email) {
    req.headers.user_email = sanitizeEmailHeader(req.headers.user_email);
    if (!req.headers.email) {
      req.headers.email = req.headers.user_email;
    }
  }
  const email = req.headers.email;

  // Validate email is present and not empty (same as report API)
  if (!email || typeof email !== 'string' || email.trim().length === 0) {
    logger.info('Header validation failed - email header missing or empty', {
      requestId: req.requestId,
    });
    auditService.log('EMAIL_HEADER_MISSING', 'Email header missing in API request').catch((err) => {
      logger.error('Failed to log audit event EMAIL_HEADER_MISSING', { error: err.message });
    });
    return {
      errorResponse: errorResponse(
        res,
        'Email header is required and cannot be empty',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      ),
    };
  }

  // Validate email format (same as report API)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    logger.info('Header validation failed - invalid email format', {
      requestId: req.requestId,
      email,
    });
    auditService
      .log('INVALID_EMAIL_FORMAT', `Invalid email format received: ${email}`)
      .catch((err) => {
        logger.error('Failed to log audit event INVALID_EMAIL_FORMAT', { error: err.message });
      });
    return {
      errorResponse: errorResponse(
        res,
        'Email header must be a valid email address',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      ),
    };
  }
  return { email };
};

/**
 * Validate email header when optional (for pending reports API).
 * If email/user_email has a value, it must be a valid email; if missing or empty, allowed.
 * Returns { email } (email may be undefined), or { errorResponse } when value is present but invalid.
 */
const validateOptionalEmailHeaderAtController = (req, res) => {
  if (req.headers.email) {
    req.headers.email = sanitizeEmailHeader(req.headers.email);
  }
  if (req.headers.user_email) {
    req.headers.user_email = sanitizeEmailHeader(req.headers.user_email);
    if (!req.headers.email) {
      req.headers.email = req.headers.user_email;
    }
  }
  const email = req.headers.email;
  const trimmed = typeof email === 'string' ? email.trim() : '';

  // Optional: no value → allow, no validation
  if (!trimmed) {
    return { email: undefined };
  }

  // Value present → validate format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    logger.info('Header validation failed - invalid email format', {
      requestId: req.requestId,
      email: trimmed,
    });
    auditService
      .log('INVALID_EMAIL_FORMAT', `Invalid email format received: ${trimmed}`)
      .catch((err) => {
        logger.error('Failed to log audit event INVALID_EMAIL_FORMAT', { error: err.message });
      });
    return {
      errorResponse: errorResponse(
        res,
        'Email header must be a valid email address',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      ),
    };
  }
  return { email: trimmed };
};

/**
 * Get available reports for the authenticated user
 * Returns reports based on user's role (ADMIN, TM, ASM, RSM, etc.)
 *
 * @param {Object} req - Express request object
 * @param {Object} req.headers - Request headers
 * @param {string} req.headers.user_email - User email address (validated by middleware)
 * @param {string} req.requestId - Request ID for tracing
 * @param {Object} res - Express response object
 * @returns {Promise<Object>} Express response with available reports
 */
/**
 * Role-based available filter options (hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM)
 * - ADMIN: ih, vh, dh, nsm, sm, asm, rsm, tm, division, cluster
 * - IH: ih, vh, dh, nsm, sm, asm, rsm, tm
 * - VH: vh, dh, nsm, sm, asm, rsm, tm
 * - DH: dh, nsm, sm, asm, rsm, tm
 * - NSM: nsm, sm, asm, rsm, tm
 * - SM: sm, asm, rsm, tm
 * - RSM: asm, rsm, tm
 * - ASM: tm
 * - PSR / TM: (none)
 * Filter order is configured in site_settings.filter_order (default: month, cluster, division, sm, rsm, asm, tm)
 */
export const getReports = async (req, res) => {
  const startTime = Date.now();
  const { user_email } = req.headers;

  try {
    // Log bot conversation initiation
    await auditService.log('INITIATE_BOT', `Bot initiated conversation for ${user_email}`);

    logger.info('Getting available reports', {
      user_email,
      requestId: req.requestId,
    });

    // Resolve user role and hierarchy
    // Check if user is admin first (returns null if not admin, does not throw)
    let role;
    let isAdmin = false;

    try {
      const adminResult = await astraReportService.getAdminPositionFromEmail(user_email);
      if (adminResult?.role) {
        role = adminResult.role;
        isAdmin = true;
        logger.info('User is admin', {
          user_email,
          role,
          requestId: req.requestId,
        });

        // Log user validation success (admin)
        await auditService.log('USER_VALIDATED', `User ${user_email} validated with role ${role}`);
      }
    } catch (adminError) {
      // Admin check failed, will try normal user flow
      logger.debug('Admin check failed, trying normal user flow', {
        user_email,
        error: adminError.message,
        requestId: req.requestId,
      });
    }

    // If not admin, fetch normal user role/hierarchy
    if (!role) {
      try {
        const userResult = await astraReportService.getPositionFromEmail(user_email);
        role = userResult?.role;

        if (role) {
          logger.info('User role resolved', {
            user_email,
            role,
            requestId: req.requestId,
          });

          // Log user validation success
          await auditService.log(
            'USER_VALIDATED',
            `User ${user_email} validated with role ${role}`
          );
        }
      } catch (error) {
        // Handle specific "User not found" error - check for the actual error message pattern
        if (
          error.message?.includes('not found in the system hierarchy') ||
          error.message?.includes('User not found in hierarchy')
        ) {
          logger.warn('User not found in hierarchy', {
            user_email,
            error: error.message,
            requestId: req.requestId,
          });

          // Log unauthorized access attempt
          await auditService.log('UNAUTHORIZED_ACCESS', `Unauthorized access by ${user_email}`);

          // Return 401 Unauthorized - do not expose internal hierarchy details
          return errorResponse(
            res,
            'User is not authorized to access reports.',
            401,
            'UNAUTHORIZED',
            req.requestId,
            req
          );
        }

        // Re-throw unexpected errors
        logger.error('Error resolving user role', {
          user_email,
          error: error.message,
          stack: error.stack,
          requestId: req.requestId,
        });
        throw error;
      }
    }

    // Validate role was resolved
    if (!role) {
      logger.warn('Role could not be resolved for user', {
        user_email,
        requestId: req.requestId,
      });

      // Log unauthorized access attempt
      await auditService.log('UNAUTHORIZED_ACCESS', `Unauthorized access by ${user_email}`);

      // Return 401 Unauthorized - user role could not be resolved
      return errorResponse(
        res,
        'User is not authorized to access reports.',
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    // Fetch reports for the user's role with default filters (grouped by category)
    const reportsData = await reportsService.getReports(role, user_email);

    // Validate response structure
    if (!reportsData || typeof reportsData !== 'object' || !Array.isArray(reportsData.categories)) {
      logger.error('Reports service returned invalid data', {
        user_email,
        role,
        reportsType: typeof reportsData,
        requestId: req.requestId,
      });

      return errorResponse(
        res,
        'Failed to retrieve reports - invalid response format',
        500,
        'INTERNAL_SERVER_ERROR',
        req.requestId,
        req
      );
    }

    const duration = Date.now() - startTime;
    const { categories, last_sync_date, available_filters, default_filters } = reportsData;

    // Calculate total reports count across all categories
    const totalReportsCount = categories.reduce(
      (sum, category) => sum + (category.reports?.length || 0),
      0
    );

    // If no reports are available, return standardized NO_DATA_FOUND error
    if (totalReportsCount === 0) {
      logger.info('No reports available for user role', {
        user_email,
        role,
        isAdmin,
        duration: `${duration}ms`,
        requestId: req.requestId,
      });

      // Log reports not available
      await auditService.log(
        'REPORTS_NOT_AVAILABLE',
        `No reports available for ${user_email} with role ${role}`
      );

      return errorResponse(
        res,
        'No reports are available for the user',
        404,
        'NO_DATA_FOUND',
        req.requestId,
        req
      );
    }

    logger.info('Reports retrieved successfully', {
      user_email,
      role,
      isAdmin,
      categoryCount: categories.length,
      totalReportCount: totalReportsCount,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    // Log reports fetched successfully
    await auditService.log(
      'REPORTS_FETCHED',
      `Reports fetched successfully for ${user_email} with role ${role}`
    );

    return successResponse(
      res,
      {
        last_sync_date: last_sync_date || null,
        available_filters: available_filters || [],
        default_filters: default_filters || [],
        categories,
      },
      200,
      req.requestId,
      req,
      `Reports fetched successfully for ${user_email}`
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Check if it's a user validation error (should be 400 Bad Request)
    if (
      error.message?.includes('not found in the system hierarchy') ||
      error.message?.includes('User not found in hierarchy') ||
      error.message?.includes('Unable to identify the role') ||
      error.message?.includes('contact your administrator')
    ) {
      logger.warn('User validation error in reports endpoint', {
        user_email,
        error: error.message,
        duration: `${duration}ms`,
        requestId: req.requestId,
      });

      // Log unauthorized access attempt
      await auditService.log('UNAUTHORIZED_ACCESS', `Unauthorized access by ${user_email}`);

      // Return 400 Bad Request - this is a client error
      return errorResponse(
        res,
        error.message || `User with email '${user_email}' is not found in the system hierarchy.`,
        400,
        'BAD_REQUEST',
        req.requestId,
        req
      );
    }

    logger.error('Error getting reports', {
      user_email,
      error: error.message,
      stack: error.stack,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    // Log API failure
    await auditService.log(
      'API_FAILURE',
      `API Error: ${error.message || 'An error occurred while retrieving reports'}`
    );

    // Return appropriate error response for unexpected errors
    return errorResponse(
      res,
      error.message || 'An error occurred while retrieving reports',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};
//#region [SLOW PATH report status and download]
const getStatusDetails = (jobStatus) => {
  const finalStatus =
    jobStatus === 'queued'
      ? 'PENDING'
      : jobStatus === 'processing' || jobStatus === 'generating_file'
        ? 'IN_PROGRESS'
        : jobStatus === 'completed'
          ? 'COMPLETED'
          : jobStatus === 'failed'
            ? 'FAILED'
            : jobStatus === 'expired'
              ? 'EXPIRED'
              : 'UNKNOWN';
  return finalStatus;
};
//#region [Get Report Status]
export const getReportStatus = async (req, res) => {
  const emailValidation = validateEmailHeaderAtController(req, res);
  if (emailValidation.errorResponse) return emailValidation.errorResponse;

  const { email } = emailValidation;
  const { jobId } = req.params;

  if (!jobId || jobId.trim() === '') {
    logger.warn('Invalid parameters for getting report status', {
      user_email: email,
      jobId,
    });
    await auditService.log('INVALID_REQUEST', 'Invalid job id or malformed request');
    return errorResponse(
      res,
      'Invalid parameters: jobId is required',
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  if (!isValidUuid(jobId)) {
    logger.warn('Invalid job id format', { user_email: email, jobId });
    await auditService.log('INVALID_REQUEST', 'Invalid job id or malformed request');
    return errorResponse(
      res,
      'Invalid jobId format: ' + jobId,
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  try {
    logger.info('Getting report status', {
      user_email: email,
      jobId,
    });

    const actionValue = 'PENDING_REPORT_STATUS_REQUESTED';
    const eventConfig = getAuditEvent(actionValue);
    let description = `Pending report status requested for job id [job_id]`;
    if (eventConfig) {
      description = eventConfig.description_template
        ? eventConfig.description_template
        : description;
    }
    await auditService.log(actionValue, description.replace('[job_id]', jobId));

    const jobRecordDetails = await reportsService.getReportStatus(jobId, email);

    if (!jobRecordDetails?.success) {
      logger.warn('Report status not found', {
        user_email: email,
        jobId,
      });
      await auditService.log(
        'REPORT_STATUS_NOT_FOUND',
        `Report status not found for the given job id: ${jobId}`
      );
      return errorResponse(
        res,
        jobRecordDetails.message || 'No report status found for the given job id',
        404,
        'NO_DATA_FOUND',
        req.requestId,
        req
      );
    }

    const responseData = {
      report_name: jobRecordDetails?.reportMaster?.title || '',
      report_key: jobRecordDetails.report_key,
      user_email: jobRecordDetails.payload.email,
      file_name: jobRecordDetails.file_name,
      sharepoint_url: jobRecordDetails.sharepoint_url,
      job_id: jobRecordDetails.job_id,
    };

    let jobStatus = jobRecordDetails?.status?.toLowerCase();
    const status =
      jobStatus === 'queued'
        ? 'PENDING'
        : jobStatus === 'processing' || jobStatus === 'generating_file'
          ? 'IN_PROGRESS'
          : jobStatus === 'completed'
            ? 'COMPLETED'
            : jobStatus === 'failed'
              ? 'FAILED'
              : jobStatus === 'expired'
                ? 'EXPIRED'
                : 'UNKNOWN';

    responseData.status = status;

    if (status === 'COMPLETED' || status === 'FAILED' || status === 'EXPIRED') {
      responseData.completed_at = jobRecordDetails.updated_at;
    }
    return successResponse(
      res,
      responseData,
      200,
      req.requestId,
      req,
      'Report status fetched successfully'
    );
  } catch (error) {
    logger.warn('Error getting report status - treating as job not found', {
      user_email: email,
      jobId,
      error: error.message,
      requestId: req.requestId,
    });
    await auditService.log('JOB_NOT_FOUND', `Job id ${jobId} not found in the table`);
    return errorResponse(
      res,
      'Job id not found in the table',
      404,
      'JOB_NOT_FOUND',
      req.requestId,
      req
    );
  }
};
//#endregion

//#region [Download Report ]
export const downloadReportFromJobID = async (req, res) => {
  const emailValidation = validateEmailHeaderAtController(req, res);
  if (emailValidation.errorResponse) return emailValidation.errorResponse;

  const { email } = emailValidation;
  const { jobId } = req.params;

  if (!jobId || jobId.trim() === '') {
    logger.warn('Invalid parameters for getting report', {
      user_email: email,
      jobId,
    });
    await auditService.log('INVALID_PARAMETERS', 'Invalid job id or malformed request');
    return errorResponse(
      res,
      'Invalid parameters: jobId is required',
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  if (!isValidUuid(jobId)) {
    logger.warn('Invalid job id format', { user_email: email, jobId });
    await auditService.log('INVALID_PARAMETERS', `Invalid job id format: ${jobId}`);
    return errorResponse(
      res,
      'Invalid jobId format: ' + jobId,
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  try {
    logger.info('Getting report', {
      user_email: email,
      jobId,
    });

    const actionValue = 'PENDING_REPORT_DOWNLOAD_REQUESTED';
    const eventConfig = getAuditEvent(actionValue);
    let description = `Pending report download requested for job id [job_id] by [email]`;
    if (eventConfig) {
      description = eventConfig.description_template
        ? eventConfig.description_template
        : description;
    }
    await auditService.log(
      actionValue,
      description.replace('[job_id]', jobId).replace('[email]', email)
    );

    const jobRecordDetails = await reportsService.getReportForDownload(jobId, email);

    if (!jobRecordDetails?.success) {
      logger.warn('Report not found', {
        user_email: email,
        jobId,
      });
      await auditService.log('REPORT_NOT_FOUND', `Report not found for the given job id: ${jobId}`);
      return errorResponse(
        res,
        jobRecordDetails.message || 'No report found for the given job id',
        404,
        'NO_DATA_FOUND',
        req.requestId,
        req
      );
    }

    const responseData = {
      report_name: jobRecordDetails?.reportMaster?.title || '',
      report_key: jobRecordDetails.report_key,
      user_email: jobRecordDetails.payload.email,
      file_name: jobRecordDetails.file_name,
      sharepoint_url: jobRecordDetails.sharepoint_url,
      job_id: jobRecordDetails.job_id,
    };

    let jobStatus = jobRecordDetails?.status?.toLowerCase();
    const status =
      jobStatus === 'queued'
        ? 'PENDING'
        : jobStatus === 'processing' || jobStatus === 'generating_file'
          ? 'IN_PROGRESS'
          : jobStatus === 'completed'
            ? 'COMPLETED'
            : jobStatus === 'failed'
              ? 'FAILED'
              : jobStatus === 'expired'
                ? 'EXPIRED'
                : 'UNKNOWN';

    responseData.status = status;

    if (status === 'COMPLETED' || status === 'FAILED' || status === 'EXPIRED') {
      responseData.completed_at = jobRecordDetails.updated_at;
    }

    // await reportsService.markPendingReportAsNotPending(jobId);
    return successResponse(
      res,
      responseData,
      200,
      req.requestId,
      req,
      'Report fetched successfully'
    );
  } catch (error) {
    logger.error('Error getting report', {
      user_email: email,
      jobId,
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
    });
    await auditService.log(
      'INTERNAL_SERVER_ERROR',
      `An error occurred while retrieving report for download: ${error.message}`
    );
    return errorResponse(
      res,
      error.message || 'An error occurred while retrieving report for download',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};

/**
 * Fetch reports - bulk update pending_report to false when status is InProgress.
 * POST /api/v1/reports/fetch
 * Body: { job_ids: string[], status: string }
 */
export const fetchReports = async (req, res) => {
  const { job_ids: jobIds, status } = req.body || {};

  if (!Array.isArray(jobIds) || jobIds.length === 0) {
    logger.warn('Invalid parameters for fetch reports', { job_ids: jobIds });
    await auditService.log('INVALID_PARAMETERS', 'job_ids must be a non-empty array');
    return errorResponse(
      res,
      'Invalid parameters: job_ids is required and must be a non-empty array',
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  const invalidIds = jobIds.filter(
    (id) => !id || typeof id !== 'string' || !isValidUuid(id.trim())
  );
  if (invalidIds.length > 0) {
    logger.warn('Invalid job id format in fetch reports', { invalidIds });
    await auditService.log(
      'INVALID_PARAMETERS',
      `Invalid job id format(s): ${invalidIds.join(', ')}`
    );
    return errorResponse(
      res,
      `Invalid job_id format: all job_ids must be valid UUIDs`,
      400,
      'BAD_REQUEST',
      req.requestId,
      req
    );
  }

  const normalizedStatus = (status && typeof status === 'string' ? status : '').trim();

  if (normalizedStatus.toLowerCase() !== 'inprogress') {
    return successResponse(
      res,
      { updatedCount: 0, message: 'No update performed - status is not InProgress' },
      200,
      req.requestId,
      req,
      'Fetch completed'
    );
  }

  try {
    logger.info('Fetch reports - updating pending_report for InProgress jobs', { jobIds });
    const result = await reportsService.markPendingReportsAsNotPendingBulk(jobIds);
    return successResponse(
      res,
      { updatedCount: result.updatedCount ?? 0 },
      200,
      req.requestId,
      req,
      'Reports fetch completed successfully'
    );
  } catch (error) {
    logger.error('Error in fetch reports', {
      jobIds,
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
    });
    await auditService.log('INTERNAL_SERVER_ERROR', `Fetch reports failed: ${error.message}`);
    return errorResponse(
      res,
      error.message || 'An error occurred while fetching reports',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};

//#endregion

//#region [Get List of Pending Reports]
export const getPendingReports = async (req, res) => {
  // Email is optional for pending API; if provided, validate format
  const emailValidation = validateOptionalEmailHeaderAtController(req, res);
  if (emailValidation.errorResponse) return emailValidation.errorResponse;

  const user_email = emailValidation.email;
  let { from_date, to_date } = req.headers;
  const isReportScheduleHeader =
    req.headers.is_report_schedule ?? req.headers['is-report-schedule'];
  const isReportSchedule =
    isReportScheduleHeader === 'true' || isReportScheduleHeader === '1';
  let expiryWindowDays = 7;

  //#region [Vlidate / Fetch and Set Default Duration]

  if (from_date && to_date) {
    const endDateMoment = moment(to_date, 'YYYY/MM/DD HH:mm');
    const startDateMoment = moment(from_date, 'YYYY/MM/DD HH:mm');

    let actionName = 'INVALID_REQUEST';
    let description = 'Invalid input or parameters';
    const momentToday = moment();
    const eventConfig = getAuditEvent(actionName);
    if (eventConfig) {
      description = eventConfig.description_template
        ? eventConfig.description_template
        : description;
    }

    if (!startDateMoment.isValid() || !endDateMoment.isValid()) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'Invalid date format, Expected format: YYYY/MM/DD HH:mm',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    } else if (endDateMoment.isBefore(startDateMoment)) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'end_date is before start_date. Please provide a valid date range.',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    } else if (endDateMoment.isAfter(momentToday) || startDateMoment.isAfter(momentToday)) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'end_date and start_date must be less then current time.',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    } else {
      const siteSettings = await getSiteSettings(['pending_report_requests_expiry_window']);
      expiryWindowDays =
        parseInt(siteSettings['pending_report_requests_expiry_window']) || expiryWindowDays;

      const ranegDays = endDateMoment.diff(startDateMoment, 'days');
      if (ranegDays > expiryWindowDays) {
        await auditService.log(actionName, description);
        return errorResponse(
          res,
          `Date range exceeds the maximum allowed duration of ${expiryWindowDays} days.`,
          400,
          'INVALID_REQUEST',
          req.requestId,
          req
        );
      }
    }
  } else if (from_date) {
    let actionName = 'INVALID_REQUEST';
    let description = 'Invalid input or parameters';
    const momentToday = moment(new Date());
    const startDateMoment = moment(from_date, 'YYYY/MM/DD HH:mm');
    if (!startDateMoment.isValid()) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'Invalid date format, Expected format: YYYY/MM/DD HH:mm',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    } else if (startDateMoment.isAfter(momentToday)) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'start_date must be less then current time.',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }
  } else if (to_date) {
    let actionName = 'INVALID_REQUEST';
    let description = 'Invalid input or parameters';
    const momentToday = moment(new Date());
    const endDateMoment = moment(to_date, 'YYYY/MM/DD HH:mm');
    if (!endDateMoment.isValid()) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'Invalid date format, Expected format: YYYY/MM/DD HH:mm',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    } else if (endDateMoment.isAfter(momentToday)) {
      await auditService.log(actionName, description);
      return errorResponse(
        res,
        'start_date must be less then current time.',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }
  }

  if (!from_date || !to_date) {
    const siteSettings = await getSiteSettings(['pending_report_requests_expiry_window']);
    expiryWindowDays =
      parseInt(siteSettings['pending_report_requests_expiry_window']) || expiryWindowDays;

    if (!from_date && !to_date) {
      from_date = moment().subtract(expiryWindowDays, 'days').format('YYYY/MM/DD HH:mm');
      to_date = moment().format('YYYY/MM/DD HH:mm');
    } else if (!from_date) {
      from_date = moment(to_date, 'YYYY/MM/DD HH:mm')
        .subtract(expiryWindowDays, 'days')
        .format('YYYY/MM/DD HH:mm');
    } else if (!to_date) {
      const toDateMoment = moment(from_date, 'YYYY/MM/DD HH:mm').add(expiryWindowDays, 'days');
      if (toDateMoment.isAfter(moment())) {
        to_date = moment().format('YYYY/MM/DD HH:mm');
      } else {
        to_date = toDateMoment.format('YYYY/MM/DD HH:mm');
      }
    }
  }

  //#endregion

  //#region [Fetch and Send Pending Reports Within Duration & for Intented Email]
  let actionName = 'PENDING_REPORT_REQUESTED';
  let description = 'Pending report requested from [Start Date] to [End Date] for [Email/All]';
  const eventConfig = getAuditEvent(actionName);
  if (eventConfig) {
    description = eventConfig.description_template ? eventConfig.description_template : description;
  }

  await auditService.log(
    actionName,
    description
      .replace('[Start Date]', from_date)
      .replace('[End Date]', to_date)
      .replace('[Email/All]', user_email || 'All')
  );

  const pendingReports = await reportsService.getPendingReports(
    user_email,
    from_date,
    to_date,
    isReportSchedule
  );
  const reports = pendingReports.map((report) => {
    const reportDetails = {
      report_name: report?.reportMaster?.title || '',
      report_key: report.report_key,
      user_email: report.payload.email,
      file_name: report.file_name,
      sharepoint_url: report.sharepoint_url,
      job_id: report.job_id,
      status: getStatusDetails(report.status),
      is_report_schedule: report.is_report_schedule === true,
    };

    if (
      reportDetails.status === 'COMPLETED' ||
      reportDetails.status === 'FAILED' ||
      reportDetails.status === 'EXPIRED'
    ) {
      reportDetails.completed_at = report.updated_at;
    }
    return reportDetails;
  });

  logger.info('Pending reports fetched successfully', {
    user_email,
    from_date,
    to_date,
    count: pendingReports.length,
    requestId: req.requestId,
  });

  if (pendingReports.length != 0) {
    return successResponse(
      res,
      reports,
      200,
      req.requestId,
      req,
      'Pending reports request logged successfully'
    );
  } else {
    return errorResponse(res, 'No pending reports found', 404, 'NO_DATA_FOUND', req.requestId, req);
  }
  //#endregion
};
//#endregion

//#endregion
