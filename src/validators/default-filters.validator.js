/**
 * Default Filters validation schemas using Joi
 */
import Joi from 'joi';
import { errorResponse } from '../utils/response.js';

/**
 * Header validation schema for default filters endpoints
 * Validates user_email header
 */
export const defaultFiltersHeaderSchema = Joi.object({
  user_email: Joi.string().email().required().messages({
    'string.email': 'user_email header must be a valid email address',
    'any.required': 'user_email header is required',
    'string.empty': 'user_email header cannot be empty',
  }),
}).unknown(true); // Allow other headers

/**
 * Request body schema for saving default filter
 */
export const saveDefaultFilterSchema = Joi.object({
  report_key: Joi.string().required().messages({
    'any.required': 'report_key is required',
    'string.empty': 'report_key cannot be empty',
  }),
  filters: Joi.object().required().messages({
    'any.required': 'filters is required',
    'object.base': 'filters must be an object',
  }),
});

/**
 * Custom middleware to validate headers
 * Since Joi validate middleware only works with body/query/params,
 * we need a custom middleware for headers
 */
export const validateDefaultFiltersHeaders = (schema) => {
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
        errors[0]?.message || 'Header validation failed',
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
