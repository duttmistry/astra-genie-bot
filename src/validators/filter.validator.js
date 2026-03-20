/**
 * Filter API validation schemas using Joi
 * Validates field_name (SM, RSM, ASM, TM, CLUSTER, DIVISION) and search_value (required, non-empty)
 */
import Joi from 'joi';
import { errorResponse } from '../utils/response.js';
import auditService from '../utils/audit.service.js';
import { VALID_MONTH_FILTER_KEYS } from '../utils/astra-report.util.js';

const ALLOWED_FIELD_NAMES = [
  'IH',
  'VH',
  'DH',
  'NSM',
  'SM',
  'RSM',
  'ASM',
  'TM',
  'CLUSTER',
  'DIVISION',
];

/**
 * Schema for filter options request.
 * field_name: required, one of SM, RSM, ASM, TM, CLUSTER, DIVISION (case-insensitive, normalized to uppercase).
 * search_value: required; must not be empty.
 */
export const filterOptionsQuerySchema = Joi.object({
  field_name: Joi.string()
    .uppercase()
    .valid(...ALLOWED_FIELD_NAMES)
    .required()
    .messages({
      'any.required': 'field_name is required',
      'any.only': `field_name must be one of: ${ALLOWED_FIELD_NAMES.join(', ')}`,
      'string.empty': 'field_name cannot be empty',
    }),
  search_value: Joi.string()
    .required()
    .custom((value, helpers) => {
      if (value !== undefined && value !== null && String(value).trim() === '') {
        return helpers.error('string.searchValueNotEmpty');
      }
      return value;
    })
    .messages({
      'any.required': 'search_value is required',
      'string.empty': 'search_value cannot be empty',
      'string.searchValueNotEmpty': 'search_value cannot be empty',
    }),
}).unknown(false);

/**
 * Header schema for filter options (field_name and search_value from headers).
 * Same rules: field_name and search_value required; search_value must not be empty.
 */
export const filterOptionsHeaderSchema = Joi.object({
  field_name: Joi.string()
    .uppercase()
    .valid(...ALLOWED_FIELD_NAMES)
    .required()
    .messages({
      'any.required': 'field_name header is required',
      'any.only': `field_name must be one of: ${ALLOWED_FIELD_NAMES.join(', ')}`,
      'string.empty': 'field_name header cannot be empty',
    }),
  search_value: Joi.string()
    .required()
    .custom((value, helpers) => {
      if (value !== undefined && value !== null && String(value).trim() === '') {
        return helpers.error('string.searchValueNotEmpty');
      }
      return value;
    })
    .messages({
      'any.required': 'search_value header is required',
      'string.empty': 'search_value cannot be empty',
      'string.searchValueNotEmpty': 'search_value cannot be empty',
    }),
}).unknown(true);

/**
 * Schema for POST body filters (optional arrays to scope data before searching).
 * month: required string for hierarchy time_key scope (e.g. current_month, last_month, rolling_quarter).
 * ih, vh, dh, nsm, sm, rsm, asm, tm: arrays of position IDs; cluster, division: arrays of strings.
 */
export const filterOptionsBodySchema = Joi.object({
  month: Joi.string()
    .required()
    .trim()
    .lowercase()
    .valid(...VALID_MONTH_FILTER_KEYS)
    .messages({
      'any.required': 'month is required',
      'string.empty': 'month cannot be empty',
      'any.only': `month must be one of: ${VALID_MONTH_FILTER_KEYS.join(', ')}`,
    }),
  ih: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  vh: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  dh: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  nsm: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  sm: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  rsm: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  asm: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  tm: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
  cluster: Joi.array().items(Joi.string().allow('')).default([]),
  division: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number())).default([]),
}).unknown(false);

/**
 * Schema for POST filter options. field_name required; search_value optional (when empty, no search filter).
 */
export const filterOptionsPostSchema = Joi.object({
  field_name: Joi.string()
    .uppercase()
    .valid(...ALLOWED_FIELD_NAMES)
    .required()
    .messages({
      'any.required': 'field_name is required',
      'any.only': `field_name must be one of: ${ALLOWED_FIELD_NAMES.join(', ')}`,
      'string.empty': 'field_name cannot be empty',
    }),
  search_value: Joi.string().allow('', null).optional().default(''),
}).unknown(false);

/**
 * Validate filter options from query and/or headers.
 * Merges query and headers: query takes precedence over headers (field_name and search_value can come from either).
 * @param {Object} schema - Joi schema (filterOptionsQuerySchema)
 */
export const validateFilterOptions = (schema = filterOptionsQuerySchema) => {
  return async (req, res, next) => {
    const field_name = req.headers?.field_name;
    const search_value = req.headers?.search_value;

    const toValidate = { field_name, search_value };
    const { error, value } = schema.validate(toValidate, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      const firstMessage = errors[0]?.message || 'Filter validation failed';
      const userEmail = req.headers?.user_email || 'anonymous';
      await auditService.log(
        'FILTER_VALIDATION_FAILED',
        `Filter validation failed: ${firstMessage} by ${userEmail}`
      );

      return errorResponse(res, firstMessage, 400, 'VALIDATION_ERROR', req.requestId, req);
    }

    req.filterParams = {
      field_name: (value.field_name || '').toString().toUpperCase(),
      search_value: String(value.search_value ?? '').trim(),
    };
    next();
  };
};

/**
 * Validate POST filter options. Uses headers for field_name and search_value; body for optional filters.
 * @param {Object} bodySchema - Joi schema for body (filterOptionsBodySchema)
 * @param {Object} postSchema - Joi schema for field_name + search_value (filterOptionsPostSchema)
 */
export const validateFilterOptionsPost = (
  bodySchema = filterOptionsBodySchema,
  postSchema = filterOptionsPostSchema
) => {
  return async (req, res, next) => {
    const field_name = req.headers?.field_name ?? req.body?.field_name;
    const search_value =
      req.headers?.search_value !== undefined
        ? req.headers.search_value
        : (req.body?.search_value ?? '');

    const { error: postError, value: postValue } = postSchema.validate(
      { field_name, search_value },
      { abortEarly: false, stripUnknown: true }
    );

    if (postError) {
      const firstMessage = postError.details[0]?.message || 'Filter validation failed';
      const userEmail = req.headers?.user_email || 'anonymous';
      await auditService.log(
        'FILTER_VALIDATION_FAILED',
        `Filter POST validation failed: ${firstMessage} by ${userEmail}`
      );
      return errorResponse(res, firstMessage, 400, 'VALIDATION_ERROR', req.requestId, req);
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { error: bodyError, value: bodyValue } = bodySchema.validate(body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (bodyError) {
      const details = bodyError.details.map((d) => ({
        field: d.path.join('.') || 'body',
        message: d.message,
        type: d.type,
      }));
      const firstDetail = details[0];
      const firstMessage = firstDetail?.message || 'Body filter validation failed';
      const fieldLabel = firstDetail?.field ? `${firstDetail.field}: ` : '';
      const userEmail = req.headers?.user_email || 'anonymous';
      await auditService.log(
        'FILTER_VALIDATION_FAILED',
        `Filter POST body validation failed: ${fieldLabel}${firstMessage} by ${userEmail}. Details: ${JSON.stringify(details)}`
      );
      return errorResponse(res, firstMessage, 400, 'VALIDATION_ERROR', req.requestId, req);
    }

    const bodyFilters = {
      month: String(bodyValue.month ?? '')
        .trim()
        .toLowerCase(),
      ih: (bodyValue.ih || []).filter((v) => v != null && String(v).trim() !== ''),
      vh: (bodyValue.vh || []).filter((v) => v != null && String(v).trim() !== ''),
      dh: (bodyValue.dh || []).filter((v) => v != null && String(v).trim() !== ''),
      nsm: (bodyValue.nsm || []).filter((v) => v != null && String(v).trim() !== ''),
      sm: (bodyValue.sm || []).filter((v) => v != null && String(v).trim() !== ''),
      rsm: (bodyValue.rsm || []).filter((v) => v != null && String(v).trim() !== ''),
      asm: (bodyValue.asm || []).filter((v) => v != null && String(v).trim() !== ''),
      tm: (bodyValue.tm || []).filter((v) => v != null && String(v).trim() !== ''),
      cluster: (bodyValue.cluster || []).filter((v) => v != null && String(v).trim() !== ''),
      division: (bodyValue.division || []).filter((v) => v != null && String(v).trim() !== ''),
    };

    req.filterParams = {
      field_name: (postValue.field_name || '').toString().toUpperCase(),
      search_value: String(postValue.search_value ?? '').trim(),
      bodyFilters,
    };
    next();
  };
};
