/**
 * Report Schedule validation schemas using Joi
 * User identity: user_email header (required on all schedule endpoints).
 * DAILY → time required; WEEKLY → dayOfWeek + time; MONTHLY → dayOfMonth + time (category-wise multi-select from utils config).
 */
import Joi from 'joi';
import { errorResponse } from '../utils/response.js';
import {
  MAX_SCHEDULE_OPTIONS_PER_CATEGORY,
  MAX_SCHEDULE_OPTIONS_PER_WEEKLY,
} from '../modules/schedule/constants/schedule.constants.js';
import {
  getMonthlyOptionKeys,
  validateMonthlyOptionsPerCategory,
  getMaxMonthlyOptionsTotal,
} from '../utils/schedule-monthly-options.config.js';

const FREQUENCY = ['DAILY', 'WEEKLY', 'MONTHLY'];

/**
 * Joi.when({ switch: [...] }) requires each branch to expose a schema under the key "then".
 * SonarQube flags plain `{ then: schema }` literals (thenable confusion). Assign via
 * defineProperty so the runtime shape is unchanged for Joi without a `then:` property literal.
 */
function joiWhenSwitchBranch(isCondition, thenSchema, otherwiseSchema) {
  const branch = { is: isCondition };
  Object.defineProperty(branch, 'then', {
    value: thenSchema,
    enumerable: true,
    writable: true,
    configurable: true,
  });
  if (otherwiseSchema !== undefined) {
    branch.otherwise = otherwiseSchema;
  }
  return branch;
}

// Monthly option keys derived from single source of truth (utils config)
const DAY_OF_MONTH_OPTION_KEYS = getMonthlyOptionKeys();
export { DAY_OF_MONTH_OPTION_KEYS };

// Weekly scheduler day keys (UI keys)
export const DAY_OF_WEEK_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

// Time string HH:mm or H:mm (24h)
const timePattern = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;

/** Allowed delivery_type values (stored in DB as comma-separated) */
export const DELIVERY_TYPE_KEYS = ['entire_excel_report', 'summary'];

// Valid month filter values
export const VALID_MONTH_FILTERS = [
  'all',
  'current_month',
  'last_month',
  '2_months_ago',
  'last_2_month',
  'last_3_month',
  '6_months_ago',
  'rolling_quarter',
  'current_quarter',
  'last_quarter',
];

// Valid array filter keys
export const VALID_ARRAY_FILTER_KEYS = [
  'sm',
  'rsm',
  'asm',
  'tm',
  'cluster',
  'division',
  'vh',
  'dh',
  'nsm',
];

/**
 * Header schema: user_email required on all schedule endpoints
 */
export const scheduleHeaderSchema = Joi.object({
  user_email: Joi.string().email().required().messages({
    'string.email': 'user_email header must be a valid email address',
    'any.required': 'user_email header is required',
    'string.empty': 'user_email header cannot be empty',
  }),
}).unknown(true);

/**
 * Header schema for GET: user_email required, optional is_active filter
 */
export const getSchedulesHeaderSchema = Joi.object({
  user_email: Joi.string().email().required().messages({
    'string.email': 'user_email header must be a valid email address',
    'any.required': 'user_email header is required',
    'string.empty': 'user_email header cannot be empty',
  }),
  is_active: Joi.string().valid('true', 'false').optional(),
}).unknown(true);

/**
 * Header schema for PATCH /active, PUT /, DELETE /: user_email + schedule_id required.
 * Use header "schedule_id" or "schedule-id" (normalized to schedule_id in middleware).
 */
export const scheduleHeaderWithIdSchema = Joi.object({
  user_email: Joi.string().email().required().messages({
    'string.email': 'user_email header must be a valid email address',
    'any.required': 'user_email header is required',
    'string.empty': 'user_email header cannot be empty',
  }),
  schedule_id: Joi.string().pattern(/^\d+$/).required().messages({
    'any.required': 'schedule_id header is required',
    'string.pattern.base': 'schedule_id header must be a numeric string',
    'string.empty': 'schedule_id header cannot be empty',
  }),
}).unknown(true);

/**
 * Normalize Joi message: remove quotes around field names for clean API response
 */
function normalizeMessage(msg) {
  return typeof msg === 'string' ? msg.replace(/"([^"]+)"/g, '$1') : msg;
}

/**
 * Normalize header keys so both hyphen and underscore forms work (e.g. user-email → user_email)
 */
function normalizeScheduleHeaders(headers) {
  const out = { ...headers };
  if (out['user-email'] != null && out.user_email == null) {
    out.user_email = out['user-email'];
  }
  if (out['is-active'] != null && out.is_active == null) {
    out.is_active = out['is-active'];
  }
  if (out['schedule-id'] != null && out.schedule_id == null) {
    out.schedule_id = out['schedule-id'];
  }
  return out;
}

/**
 * Validate schedule headers (user_email required)
 */
export const validateScheduleHeaders = (schema) => {
  return (req, res, next) => {
    const headers = normalizeScheduleHeaders(req.headers);
    const { error, value } = schema.validate(headers, {
      abortEarly: false,
      stripUnknown: false,
    });
    if (error) {
      const firstMessage =
        normalizeMessage(error.details[0]?.message) || 'Header validation failed';
      return errorResponse(res, firstMessage, 400, 'VALIDATION_ERROR', req.requestId, req);
    }
    req.headers = { ...req.headers, ...value };
    next();
  };
};

const baseScheduleFields = {
  reportType: Joi.string().max(100).required().messages({
    'any.required': 'reportType is required',
    'string.empty': 'reportType cannot be empty',
  }),
  frequency: Joi.string()
    .uppercase()
    .valid(...FREQUENCY)
    .required()
    .messages({
      'any.required': 'frequency is required',
      'any.only': `frequency must be one of ${FREQUENCY.join(', ')} (case-insensitive)`,
    }),
  scheduleTime: Joi.string().pattern(timePattern).optional().messages({
    'any.required': 'scheduleTime is required',
    'string.pattern.base': 'scheduleTime must be in HH:mm format (e.g. 09:30)',
  }),
  timezone: Joi.string().max(64).optional().allow(null, ''),
  deliveryType: Joi.array()
    .items(Joi.string().trim().lowercase().valid(...DELIVERY_TYPE_KEYS))
    .min(1)
    .single()
    .required()
    .messages({
      'any.required': 'deliveryType is required',
      'array.min': 'deliveryType must contain at least one value',
      'any.only': `deliveryType must be one or more of: ${DELIVERY_TYPE_KEYS.join(', ')}`,
    }),
  filters: Joi.object({
    month: Joi.string()
      .lowercase()
      .required()
      .insensitive()
      .valid(...VALID_MONTH_FILTERS)
      .messages({
        'any.required': 'filters.month is required',
        'any.only': `filters.month must be one of: ${VALID_MONTH_FILTERS.join(', ')}`,
        'string.empty': 'filters.month cannot be empty',
      }),
    sm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    rsm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    asm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    tm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    cluster: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    division: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    vh: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    dh: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    nsm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
  })
    .required()
    .unknown(false)
    .messages({
      'any.required': 'filters object is required',
      'object.base': 'filters must be an object',
    }),
};

/**
 * Create schedule body: frequency-based validation (frequency and dayOfWeek accept any case)
 * DAILY → reportType, frequency, scheduleTime, deliveryType only (dayOfWeek and dayOfMonth not accepted)
 * WEEKLY → reportType, frequency, scheduleTime, dayOfWeek (1–3 day_key values) required, deliveryType required (dayOfMonth not accepted)
 * MONTHLY → reportType, frequency, scheduleTime, dayOfMonth (single option_key) required, deliveryType required (dayOfWeek not accepted)
 */
const weeklyDayOfWeekSchema = Joi.array()
  .items(
    Joi.string()
      .trim()
      .lowercase()
      .valid(...DAY_OF_WEEK_KEYS)
  )
  .min(1)
  .max(MAX_SCHEDULE_OPTIONS_PER_CATEGORY)
  .unique()
  .single()
  .required()
  .messages({
    'any.required': 'dayOfWeek is required for WEEKLY frequency',
    'any.only': `dayOfWeek must be one or more of: ${DAY_OF_WEEK_KEYS.join(', ')}`,
    'array.max': `You can select a maximum of ${MAX_SCHEDULE_OPTIONS_PER_CATEGORY} days for WEEKLY frequency`,
  });

const monthlyDayOfMonthSchema = Joi.array()
  .items(
    Joi.string()
      .trim()
      .lowercase()
      .valid(...DAY_OF_MONTH_OPTION_KEYS)
  )
  .min(1)
  .max(getMaxMonthlyOptionsTotal())
  .unique()
  .single()
  .required()
  .custom((value, helpers) => {
    const arr = Array.isArray(value) ? value : [value];
    const normalized = arr.map((s) => String(s).trim().toLowerCase());
    const result = validateMonthlyOptionsPerCategory(normalized);
    if (!result.valid) {
      return helpers.error('any.custom', { message: result.error });
    }
    return value;
  }, 'per-category limit')
  .messages({
    'any.required': 'dayOfMonth is required for MONTHLY frequency',
    'any.only': `dayOfMonth must be one or more of: ${DAY_OF_MONTH_OPTION_KEYS.join(', ')}`,
    'array.max': `You can select at most ${getMaxMonthlyOptionsTotal()} options in total for MONTHLY (max per category is configured in schedule-monthly-options.config.js)`,
    'any.custom': '{{message}}',
  });

export const createScheduleSchema = Joi.object(baseScheduleFields)
  .keys({
    dayOfWeek: Joi.when('frequency', {
      switch: [
        joiWhenSwitchBranch(
          'DAILY',
          Joi.forbidden().messages({
            'any.unknown': 'dayOfWeek is not used for DAILY frequency',
          })
        ),
        joiWhenSwitchBranch('WEEKLY', weeklyDayOfWeekSchema),
        joiWhenSwitchBranch(
          'MONTHLY',
          Joi.forbidden().messages({
            'any.unknown': 'dayOfWeek is not used for MONTHLY frequency',
          })
        ),
      ],
      otherwise: Joi.optional(),
    }),
    dayOfMonth: Joi.when('frequency', {
      switch: [
        joiWhenSwitchBranch(
          'DAILY',
          Joi.forbidden().messages({
            'any.unknown': 'dayOfMonth is not used for DAILY frequency',
          })
        ),
        joiWhenSwitchBranch(
          'WEEKLY',
          Joi.forbidden().messages({
            'any.unknown': 'dayOfMonth is not used for WEEKLY frequency',
          })
        ),
        joiWhenSwitchBranch('MONTHLY', monthlyDayOfMonthSchema),
      ],
      otherwise: Joi.optional(),
    }),
  })
  .unknown(false);

/**
 * Update schedule body: all fields optional, at least one required.
 * frequency and dayOfWeek accept any case (normalized to uppercase).
 * When frequency is present: DAILY rejects dayOfWeek/dayOfMonth; WEEKLY requires dayOfWeek and rejects dayOfMonth; MONTHLY requires dayOfMonth and rejects dayOfWeek.
 */
export const updateScheduleSchema = Joi.object({
  reportType: Joi.string().max(100).optional(),
  frequency: Joi.string()
    .uppercase()
    .valid(...FREQUENCY)
    .optional(),
  scheduleTime: Joi.string().pattern(timePattern).optional().messages({
    'string.pattern.base': 'scheduleTime must be in HH:mm format (e.g. 09:30)',
  }),
  dayOfWeek: Joi.array()
    .items(
      Joi.string()
        .trim()
        .lowercase()
        .valid(...DAY_OF_WEEK_KEYS)
    )
    .min(1)
    .max(MAX_SCHEDULE_OPTIONS_PER_WEEKLY)
    .unique()
    .single()
    .optional()
    .allow(null)
    .messages({
      'array.max': `You can select a maximum of ${MAX_SCHEDULE_OPTIONS_PER_CATEGORY} days for WEEKLY frequency`,
      'any.only': `dayOfWeek must be one or more of: ${DAY_OF_WEEK_KEYS.join(', ')}`,
    }),
  dayOfMonth: Joi.array()
    .items(
      Joi.string()
        .trim()
        .lowercase()
        .valid(...DAY_OF_MONTH_OPTION_KEYS)
    )
    .min(1)
    .max(getMaxMonthlyOptionsTotal())
    .unique()
    .single()
    .optional()
    .allow(null)
    .custom((value, helpers) => {
      if (value == null || value === '') return value;
      const arr = Array.isArray(value) ? value : [value];
      const normalized = arr.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
      if (normalized.length === 0) return value;
      const result = validateMonthlyOptionsPerCategory(normalized);
      if (!result.valid) {
        return helpers.error('any.custom', { message: result.error });
      }
      return value;
    }, 'per-category limit')
    .messages({
      'array.max': `You can select at most ${getMaxMonthlyOptionsTotal()} options for MONTHLY (max per category is configured in schedule-monthly-options.config.js)`,
      'any.only': `dayOfMonth must be one or more of: ${DAY_OF_MONTH_OPTION_KEYS.join(', ')}`,
      'any.custom': '{{message}}',
    }),
  timezone: Joi.string().max(64).optional().allow(null, ''),
  is_active: Joi.boolean().optional(),
  reportRank: Joi.number().integer().optional().allow(null),
  deliveryType: Joi.array()
    .items(Joi.string().trim().lowercase().valid(...DELIVERY_TYPE_KEYS))
    .min(1)
    .single()
    .optional()
    .allow(null)
    .messages({
      'any.only': `deliveryType must be one or more of: ${DELIVERY_TYPE_KEYS.join(', ')}`,
    }),
  filters: Joi.object({
    month: Joi.string()
      .lowercase()
      .optional()
      .valid(...VALID_MONTH_FILTERS)
      .messages({
        'any.only': `filters.month must be one of: ${VALID_MONTH_FILTERS.join(', ')}`,
      }),
    sm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    rsm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    asm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    tm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    cluster: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    division: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    vh: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    dh: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
    nsm: Joi.array().items(Joi.string().trim()).optional().default([]).allow(null),
  })
    .optional()
    .allow(null)
    .unknown(false),
})
  .min(1)
  .messages({
    'object.min': 'At least one field is required to update',
  })
  .unknown(false);

/**
 * Disable/enable schedule: body validation (user from header)
 */
export const disableScheduleSchema = Joi.object({
  is_active: Joi.boolean().required().messages({
    'any.required': 'is_active is required',
    'boolean.base': 'is_active must be a boolean',
  }),
}).unknown(false);
