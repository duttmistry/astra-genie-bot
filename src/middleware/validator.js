/**
 * Request validation middleware using Joi
 * Validates request body, query, and params
 */
import { BadRequestError } from '../utils/errors.js';
import { MAX_MONTHLY_OPTIONS_PER_CATEGORY } from '../utils/schedule-monthly-options.config.js';

/**
 * Normalize Joi error message: remove quotes around field names so response is clean (e.g. is_active must be a boolean)
 * @param {string} message
 * @returns {string}
 */
function normalizeValidationMessage(message) {
  if (typeof message !== 'string') return message;
  return message.replace(/"([^"]+)"/g, '$1');
}

/** Message shown when dayOfMonth fails per-category limit but Joi did not render the custom message */
function getDayOfMonthMaxPerCategoryMessage() {
  return `You can select at most ${MAX_MONTHLY_OPTIONS_PER_CATEGORY} option(s) per category for dayOfMonth.`;
}

/**
 * Validate request data using Joi schema
 * @param {Object} schema - Joi validation schema
 * @param {string} source - Source of data to validate ('body', 'query', 'params')
 * @returns {Function} Express middleware function
 */
export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    try {
      const { error, value } = schema.validate(req[source], {
        abortEarly: false,
        stripUnknown: true,
      });

      if (error) {
        const errors = error.details.map((detail) => ({
          field: detail.path.join('.'),
          message: normalizeValidationMessage(detail.message),
        }));
        // Prefer dayOfMonth "max per category" message so user always sees the limit (MAX_MONTHLY_OPTIONS_PER_CATEGORY)
        const perCategoryMessage = errors.find(
          (e) => e.message && typeof e.message === 'string' && e.message.includes('per category')
        )?.message;
        const dayOfMonthError = errors.find(
          (e) => e.field === 'dayOfMonth' || (e.field && e.field.startsWith('dayOfMonth.'))
        );
        const firstMessage =
          perCategoryMessage ||
          (dayOfMonthError ? getDayOfMonthMaxPerCategoryMessage() : null) ||
          normalizeValidationMessage(errors[0]?.message) ||
          'Missing or invalid required fields';
        // Treat Joi validation as a 400 Bad Request with a clear message
        throw new BadRequestError(firstMessage, 'VALIDATION_ERROR');
      }

      // Replace request data with validated and sanitized data
      req[source] = value;

      next();
    } catch (error) {
      next(error);
    }
  };
};
