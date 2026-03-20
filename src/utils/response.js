/**
 * Standardized API response handler
 * Provides consistent response format across all endpoints
 */
import logger from './logger.js';

/**
 * Standard response format
 * @typedef {Object} ApiResponse
 * @property {boolean} success - Indicates if the request was successful
 * @property {*} data - Response data (if successful)
 * @property {string} message - Success message
 * @property {Object} error - Error object (if failed)
 * @property {string} error.message - Error message
 * @property {string} error.code - Error code
 * @property {string} path - Request path
 * @property {string} requestId - Request ID for tracing
 */

/**
 * Extract path from request object
 * @param {Object} req - Express request object (optional)
 * @returns {string|null} Request path or null
 */
const getPathFromRequest = (req) => {
  if (!req) return null;
  // Use originalUrl if available (includes query string), otherwise use path
  return req.originalUrl || req.path || null;
};

/**
 * Success response
 * @param {Object} res - Express response object
 * @param {*} data - Response data
 * @param {number} statusCode - HTTP status code (default: 200)
 * @param {string} requestId - Request ID for tracing
 * @param {Object} req - Express request object (optional, used to extract path)
 * @param {string} message - Success message (optional, if empty or not provided, message will not be included)
 * @returns {Object} Express response
 */
export const successResponse = (
  res,
  data,
  statusCode = 200,
  requestId = null,
  req = null,
  message = null
) => {
  const response = {
    success: true,
    message: message || data?.message || null,
    data,
  };

  // Add path from request
  const path = getPathFromRequest(req);
  if (path) {
    response.path = path;
  }

  if (requestId) {
    response.requestId = requestId;
  }

  return res.status(statusCode).json(response);
};

/**
 * Error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code (default: 500)
 * @param {string} code - Error code
 * @param {string} requestId - Request ID for tracing
 * @param {Object} req - Express request object (optional, used to extract path)
 * @returns {Object} Express response
 */
export const errorResponse = (
  res,
  message,
  statusCode = 500,
  code = 'INTERNAL_ERROR',
  requestId = null,
  req = null
) => {
  const response = {
    success: false,
    error: {
      message,
      code,
    },
  };

  // Add path from request
  const path = getPathFromRequest(req);
  if (path) {
    response.path = path;
  }

  if (requestId) {
    response.requestId = requestId;
  }

  // Log error
  logger.error(`Error Response [${statusCode}]: ${message}`, { code, requestId, path });

  return res.status(statusCode).json(response);
};

/**
 * Pagination response
 * @param {Object} res - Express response object
 * @param {Array} data - Array of items
 * @param {Object} pagination - Pagination metadata
 * @param {number} pagination.page - Current page
 * @param {number} pagination.limit - Items per page
 * @param {number} pagination.total - Total items
 * @param {string} requestId - Request ID for tracing
 * @param {Object} req - Express request object (optional, used to extract path)
 * @param {string} message - Success message (optional, if empty or not provided, message will not be included)
 * @returns {Object} Express response
 */
export const paginatedResponse = (
  res,
  data,
  pagination,
  requestId = null,
  req = null,
  message = null
) => {
  const { page, limit, total } = pagination;
  const totalPages = Math.ceil(total / limit);

  const response = {
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };

  // Add path from request
  const path = getPathFromRequest(req);
  if (path) {
    response.path = path;
  }

  // Add message only if provided and not empty
  if (message && message.trim() !== '') {
    response.message = message;
  }

  if (requestId) {
    response.requestId = requestId;
  }

  return res.status(200).json(response);
};
