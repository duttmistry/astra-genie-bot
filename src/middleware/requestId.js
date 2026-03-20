/**
 * Request ID middleware
 * Generates unique request ID for tracing requests across the application
 */
import { v4 as uuidv4 } from 'uuid';

/**
 * Middleware to generate and attach request ID
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
export const requestIdMiddleware = (req, res, next) => {
  // Generate or use existing request ID
  req.requestId = req.headers['x-request-id'] || uuidv4();
  
  // Set response header
  res.setHeader('X-Request-ID', req.requestId);
  
  next();
};

