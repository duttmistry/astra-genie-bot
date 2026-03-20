/**
 * Default Filters Delete Controller
 * Handles DELETE operations for default filters
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as defaultFiltersService from '../services/default-filters.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Delete default filter by ID
 * Only allows deletion of filters belonging to the authenticated user
 *
 * @param {Object} req - Express request object
 * @param {Object} req.headers - Request headers
 * @param {string} req.headers.user_email - User email address
 * @param {Object} req.params - Request parameters
 * @param {string} req.params.id - Default filter ID
 * @param {string} req.requestId - Request ID for tracing
 * @param {Object} res - Express response object
 * @returns {Promise<Object>} Express response
 */
export const deleteDefaultFilter = async (req, res) => {
  const startTime = Date.now();
  const userEmail = req.headers.user_email;
  const { id } = req.params;

  try {
    // Validate email header
    if (!userEmail) {
      logger.warn('Missing user_email header', {
        id,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by unknown`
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

    // Validate ID parameter
    if (!id) {
      logger.warn('Missing id parameter', {
        userEmail,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        'id parameter is required',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    const filterId = parseInt(id, 10);
    if (isNaN(filterId)) {
      logger.warn('Invalid id parameter', {
        userEmail,
        id,
        requestId: req.requestId,
      });

      await auditService.log(
        'INVALID_REQUEST',
        `Invalid default filter input or unauthorized access by ${userEmail}`
      );

      return errorResponse(
        res,
        'id must be a valid number',
        400,
        'INVALID_REQUEST',
        req.requestId,
        req
      );
    }

    logger.info('Deleting default filter', {
      userEmail,
      id: filterId,
      requestId: req.requestId,
    });

    // Delete default filter (service validates ownership)
    let deletedRecord;
    try {
      deletedRecord = await defaultFiltersService.deleteDefaultFilter(filterId, userEmail);
    } catch (error) {
   
        logger.warn('Default filter belongs to another user', {
          userEmail,
          id: filterId,
          requestId: req.requestId,
        });

        await auditService.log(
          'INVALID_REQUEST',
          `Invalid default filter input or unauthorized access by ${userEmail}`
        );

        return errorResponse(
          res,
          'Default filter not found',
          400,
          'BAD_REQUEST',
          req.requestId,
          req
        );

      throw error;
    }

    const duration = Date.now() - startTime;

    // Log audit event
    await auditService.log(
      'DEFAULT_FILTER_DELETED',
      `Default filter deleted for report ${deletedRecord.report_key} by ${userEmail}`
    );

    logger.info('Default filter deleted successfully', {
      userEmail,
      id: filterId,
      report_key: deletedRecord.report_key,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    // Return success response with message
    return successResponse(
      res,
      {
        id: deletedRecord.id,
        report_key: deletedRecord.report_key,
      },
      200,
      req.requestId,
      req,
      'Default filter deleted successfully'
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error('Error deleting default filter', {
      userEmail,
      id,
      error: error.message,
      stack: error.stack,
      duration: `${duration}ms`,
      requestId: req.requestId,
    });

    return errorResponse(
      res,
      error.message || 'An error occurred while deleting default filter',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};
