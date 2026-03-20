/**
 * Centralized error handling middleware
 * Catches all errors and returns standardized error responses
 */
import logger from '../utils/logger.js';
import { errorResponse } from '../utils/response.js';
import { HttpError } from '../utils/errors.js';

/**
 * Error handling middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || null;

  // Handle JSON syntax errors (from express.json() middleware)
  if (
    err instanceof SyntaxError &&
    (err.status === 400 || err.statusCode === 400) &&
    (err.type === 'entity.parse.failed' || 'body' in err || err.message?.includes('JSON'))
  ) {
    logger.warn('JSON syntax error in request body', {
      error: err.message,
      path: req.path,
      method: req.method,
      requestId,
    });
    return errorResponse(
      res,
      'Invalid JSON in request body. Please check your request format.',
      400,
      'VALIDATION_ERROR',
      requestId,
      req
    );
  }

  // Handle known HTTP errors
  if (err instanceof HttpError) {
    return errorResponse(res, err.message, err.statusCode, err.code, requestId, req);
  }

  // Handle Joi validation errors
  if (err.isJoi) {
    const errors = err.details.map((detail) => ({
      field: detail.path.join('.'),
      message: detail.message,
    }));
    return errorResponse(res, 'Validation error', 422, 'VALIDATION_ERROR', requestId, req);
  }

  // Handle Sequelize validation errors
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return errorResponse(res, 'Validation error', 422, 'VALIDATION_ERROR', requestId, req);
  }

  // Handle Sequelize unique constraint errors
  if (err.name === 'SequelizeUniqueConstraintError') {
    return errorResponse(res, 'Resource already exists', 409, 'CONFLICT', requestId, req);
  }

  // Handle Sequelize foreign key errors
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return errorResponse(
      res,
      'Referenced resource does not exist',
      400,
      'BAD_REQUEST',
      requestId,
      req
    );
  }

  // Log unexpected errors (full detail only in logs)
  logger.error('Unexpected error:', {
    error: err.message,
    stack: err.stack,
    requestId,
    path: req.path,
    method: req.method,
  });

  // Return generic error response (avoid leaking internal details)
  return errorResponse(
    res,
    'Internal server error',
    500,
    'INTERNAL_ERROR',
    requestId,
    req
  );
};
