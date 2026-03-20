/**
 * Reports validation schemas using Joi
 */
import Joi from 'joi';
import { errorResponse } from '../utils/response.js';
import { sanitizeEmailHeader } from '../utils/email.util.js';

//#region [HELPER FUNCTIONS]
// Email sanitization helper is shared via src/utils/email.util.js
//#endregion [HELPER FUNCTIONS]

//#region [ORIGINAL VALIDATION SCHEMAS]

/**
 * Header validation schema for reports endpoints
 * Validates user_email header (original schema)
 */
export const reportsHeaderSchema = Joi.object({
  user_email: Joi.string().email().required().messages({
    'string.email': 'user_email header must be a valid email address',
    'any.required': 'user_email header is required',
    'string.empty': 'user_email header cannot be empty',
  }),
}).unknown(true); // Allow other headers

/**
 * Custom middleware to validate headers
 * Since Joi validate middleware only works with body/query/params,
 * we need a custom middleware for headers
 */
export const validateHeaders = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.headers, {
      abortEarly: false,
      stripUnknown: false, // Don't strip unknown headers
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return errorResponse(
        res,
        errors[0]?.message || errors[0]?.details[0]?.message || 'Header validation failed',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    // Replace headers with validated data (only user_email will be validated)
    req.headers = { ...req.headers, ...value };
    next();
  };
};

//#endregion [ORIGINAL VALIDATION SCHEMAS]

//#region [EXECUTE REPORT VALIDATION SCHEMAS]

/**
 * Header validation schema for execute report endpoint
 * Validates email header with sanitization (supports both 'email' and 'user_email')
 */
export const executeReportHeaderSchema = Joi.object({
  email: Joi.string()
    .custom((value, helpers) => {
      const sanitized = sanitizeEmailHeader(value);
      if (!sanitized || sanitized.length === 0) {
        return helpers.error('string.empty');
      }
      return sanitized;
    })
    .email()
    .required()
    .messages({
      'string.email': 'Email header must be a valid email address',
      'any.required': 'Email header is required',
      'string.empty': 'Email header is required and cannot be empty',
    }),
  user_email: Joi.string().email().optional().messages({
    'string.email': 'user_email header must be a valid email address',
  }),
}).unknown(true); // Allow other headers

/**
 * Body validation schema for report execution
 */
export const executeReportBodySchema = Joi.object({
  report_key: Joi.string()
    .trim()
    .required()
    .min(1)
    .messages({
      'string.base': 'report_key must be a string',
      'any.required': 'report_key is required in request body',
      'string.empty': 'report_key cannot be empty',
      'string.min': 'report_key cannot be empty',
    }),
  filters: Joi.object()
    .optional()
    .messages({
      'object.base': 'filters must be an object',
    })
    .keys({
      month: Joi.string()
        .custom((value, helpers) => {
          if (value === null || value === '') {
            return helpers.error('string.invalid');
          }
          const normalized = String(value).trim().toLowerCase();
          if (normalized.length === 0) {
            return helpers.error('string.empty');
          }
          // Validate format: alphanumeric and underscores only
          if (!/^[a-z0-9_]+$/.test(normalized)) {
            return helpers.error('string.pattern.base');
          }
          return normalized;
        })
        .optional()
        .messages({
          'string.base': 'month filter must be a string',
          'string.invalid': 'month filter cannot be null or empty',
          'string.empty': 'month filter cannot be empty',
          'string.pattern.base':
            'Month filter contains invalid characters. Only alphanumeric characters and underscores are allowed',
        }),
    })
    .unknown(true), // Allow other filter properties
}).unknown(false); // Don't allow unknown properties in body

//#endregion [EXECUTE REPORT VALIDATION SCHEMAS]

//#region [EXECUTE REPORT VALIDATION MIDDLEWARE]

/**
 * Custom middleware to validate headers for execute report endpoint
 * Handles email sanitization and supports both 'email' and 'user_email' headers
 */
export const validateExecuteReportHeaders = (schema) => {
  return (req, res, next) => {
    // Sanitize email header before validation
    if (req.headers.email) {
      req.headers.email = sanitizeEmailHeader(req.headers.email);
    }
    // Also support user_email for backward compatibility
    if (req.headers.user_email) {
      req.headers.user_email = sanitizeEmailHeader(req.headers.user_email);
      // Map user_email to email if email is not present
      if (!req.headers.email) {
        req.headers.email = req.headers.user_email;
      }
    }

    const { error, value } = schema.validate(req.headers, {
      abortEarly: false,
      stripUnknown: false, // Don't strip unknown headers
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return errorResponse(
        res,
        errors[0]?.message || 'Header validation failed',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    // Replace headers with validated data
    req.headers = { ...req.headers, ...value };
    next();
  };
};

/**
 * Body validation middleware for report execution
 */
export const validateExecuteReportBody = (req, res, next) => {
  const { error, value } = executeReportBodySchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: false,
  });

  if (error) {
    const errors = error.details.map((detail) => ({
      field: detail.path.join('.'),
      message: detail.message,
    }));

    return errorResponse(
      res,
      errors[0]?.message || 'Request body validation failed',
      400,
      'VALIDATION_ERROR',
      req.requestId,
      req
    );
  }

  // Replace body with validated and sanitized data
  req.body = value;
  next();
};

//#endregion [EXECUTE REPORT VALIDATION MIDDLEWARE]
