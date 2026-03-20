/**
 * Default Filters Create Controller
 * Handles POST operations for default filters (save/update)
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as defaultFiltersService from '../services/default-filters.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Save or update default filter for a report
 * UPSERT operation - creates if doesn't exist, updates if exists
 *
 * @param {Object} req - Express request object
 * @param {Object} req.headers - Request headers
 * @param {string} req.headers.user_email - User email address
 * @param {Object} req.body - Request body
 * @param {string} req.body.report_key - Report key
 * @param {Object} req.body.filters - Filter object
 * @param {string} req.requestId - Request ID for tracing
 * @param {Object} res - Express response object
 * @returns {Promise<Object>} Express response
 */
export const saveDefaultFilter = async (req, res) => {
  const startTime = Date.now();
  const userEmail = req.headers.user_email;
  const { report_key, filters } = req.body;

  try {
    // Validate email header
    if (!userEmail) {
      logger.warn('Missing user_email header', {
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail || 'unknown'}`
      );

      return errorResponse(
        res,
        'user_email header is required',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    // Validate request body
    if (!report_key) {
      logger.warn('Missing report_key in request body', {
        userEmail,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        'report_key is required in request body',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    if (!filters || typeof filters !== 'object') {
      logger.warn('Missing or invalid filters in request body', {
        userEmail,
        report_key,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        'filters is required and must be an object',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    logger.info('Saving default filter', {
      userEmail,
      report_key,
      requestId: req.requestId,
    });

    // Validate user exists and is authorized first
    const userInfo = await defaultFiltersService.validateUser(userEmail);
    if (!userInfo) {
      logger.warn('User not authorized', {
        userEmail,
        report_key,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        `${userEmail} is not authorized to access default filters`,
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    // Validate report exists and is active
    const reportExists = await defaultFiltersService.validateReport(report_key);
    if (!reportExists) {
      logger.warn('Report not found or inactive', {
        userEmail,
        report_key,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        `Report with key '${report_key}' not found or is inactive`,
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    // Validate user has access to this report
    const hasAccess = await defaultFiltersService.checkUserReportAccess(userEmail, report_key);
    if (!hasAccess) {
      logger.warn('User does not have access to report', {
        userEmail,
        report_key,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        `User does not have access to report '${report_key}'`,
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    // Upsert default filter
    const result = await defaultFiltersService.upsertDefaultFilter(userEmail, report_key, filters);

    const duration = Date.now() - startTime;

    // Log audit event
    const filtersStr = JSON.stringify(filters);
    if (result.wasCreated) {
      await auditService.log(
        'DEFAULT_FILTER_SAVED',
        `Default filter saved for report ${report_key} with ${filtersStr} by ${userEmail}`
      );
    } else {
      await auditService.log(
        'DEFAULT_FILTER_UPDATED',
        `Default filter updated for report ${report_key} with ${filtersStr} by ${userEmail}`
      );
    }

    logger.info('Default filter saved successfully', {
      userEmail,
      report_key,
      wasCreated: result.wasCreated,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    return successResponse(
      res,
      {
        id: result.id,
        report_key: result.report_key,
        filters: result.filters,
      },
      result.wasCreated ? 201 : 200,
      req.requestId,
      req,
      result.wasCreated
        ? 'Default filter saved successfully'
        : 'Default filter updated successfully'
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle specific user authorization errors
    if (
      error.message?.includes('not found in the system hierarchy') ||
      error.message?.includes('not found in hierarchy') ||
      error.message === 'User not found in hierarchy'
    ) {
      logger.warn('User not authorized to manage default filters', {
        userEmail,
        report_key,
        error: error.message,
        duration: `${duration}ms`,
        requestId: req.requestId,
      });

      await auditService.log(
        'UNAUTHORIZED_ACCESS',
        `User ${userEmail} attempted to manage default filters without authorization`
      );

      // Return 401 Unauthorized - do not expose hierarchy/internal details
      return errorResponse(
        res,
        'User is not authorized to manage default filters.',
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    logger.error('Error saving default filter', {
      userEmail,
      report_key,
      error: error.message,
      stack: error.stack,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    return errorResponse(
      res,
      error.message || 'An error occurred while saving default filter',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};
