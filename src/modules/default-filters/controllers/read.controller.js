/**
 * Default Filters Read Controller
 * Handles GET operations for default filters
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as defaultFiltersService from '../services/default-filters.service.js';
import logger from '../../../utils/logger.js';

/**
 * Get all default filters for the authenticated user
 * Returns only active reports assigned to the user's role with their default filters (empty object if none saved)
 *
 * @param {Object} req - Express request object
 * @param {Object} req.headers - Request headers
 * @param {string} req.headers.user_email - User email address
 * @param {string} req.requestId - Request ID for tracing
 * @param {Object} res - Express response object
 * @returns {Promise<Object>} Express response with default filters
 */
export const getDefaultFilters = async (req, res) => {
  const startTime = Date.now();
  const userEmail = req.headers.user_email;

  try {
    // Validate email header
    if (!userEmail) {
      logger.warn('Missing user_email header', {
        requestId: req.requestId,
      });

      return errorResponse(
        res,
        'user_email header is required',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    logger.info('Getting default filters', {
      userEmail,
      requestId: req.requestId,
    });

    // Validate user exists and is authorized
    const userInfo = await defaultFiltersService.validateUser(userEmail);
    if (!userInfo) {
      logger.warn('User not authorized', {
        userEmail,
        requestId: req.requestId,
      });

      return errorResponse(
        res,
        `${userEmail} is not authorized to access default filters`,
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    // Get all default filters
    const reports = await defaultFiltersService.getAllDefaultFilters(userEmail);

    const duration = Date.now() - startTime;

    logger.info('Default filters retrieved successfully', {
      userEmail,
      reportCount: reports.length,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    return successResponse(
      res,
      { reports },
      200,
      req.requestId,
      req,
      'Default filters retrieved successfully'
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error('Error getting default filters', {
      userEmail,
      error: error.message,
      stack: error.stack,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    return errorResponse(
      res,
      error.message || 'An error occurred while retrieving default filters',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};
