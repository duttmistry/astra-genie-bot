import { successResponse, errorResponse } from '../../../utils/response.js';
import { executeReport as executeReportService } from '../services/reports.service.js';
import logger from '../../../utils/logger.js';
import {
  createExecuteReportRequestLog,
  updateExecuteReportRequestLog,
} from '../../../services/execute-reports-request-log.service.js';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import db from '../../../models/index.js';
import * as astraReportService from '../services/astra-report.service.js';
import auditService from '../../../utils/audit.service.js';
import { getSiteSettings } from '../../site-settings/services/site-setting.service.js';
import { sanitizeEmailHeader } from '../../../utils/email.util.js';
import { formatMonthFilterName } from '../../../utils/astra-report.util.js';

// Enable custom parse format plugin for dayjs
dayjs.extend(customParseFormat);

// Default allowed month filter keys for execute report API (fallback; aligned with astra-report.util BUILD_TIME_KEY_MONTH_FILTER)
const DEFAULT_ALLOWED_MONTH_FILTER_KEYS = [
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

let cachedAllowedMonthFilterKeys = null;
let cachedAllowedMonthFilterKeysLoadedAt = 0;
const MONTH_KEYS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const loadAllowedMonthFilterKeys = async () => {
  // Return cached value when fresh
  if (
    Array.isArray(cachedAllowedMonthFilterKeys) &&
    cachedAllowedMonthFilterKeys.length > 0 &&
    Date.now() - cachedAllowedMonthFilterKeysLoadedAt < MONTH_KEYS_CACHE_TTL_MS
  ) {
    return cachedAllowedMonthFilterKeys;
  }

  try {
    const settingsResult = await getSiteSettings(['available_filters']);
    const rows = settingsResult?.data || [];
    const availableFiltersRow = rows.find((r) => r.key === 'available_filters');

    if (!availableFiltersRow || !availableFiltersRow.value) {
      cachedAllowedMonthFilterKeys = DEFAULT_ALLOWED_MONTH_FILTER_KEYS;
      cachedAllowedMonthFilterKeysLoadedAt = Date.now();
      return cachedAllowedMonthFilterKeys;
    }

    let parsed = null;
    try {
      parsed =
        typeof availableFiltersRow.value === 'string'
          ? JSON.parse(availableFiltersRow.value)
          : availableFiltersRow.value;
    } catch (parseError) {
      logger.warn(
        'Failed to parse available_filters from site_settings, using default month keys',
        {
          error: parseError.message,
        }
      );
      cachedAllowedMonthFilterKeys = DEFAULT_ALLOWED_MONTH_FILTER_KEYS;
      cachedAllowedMonthFilterKeysLoadedAt = Date.now();
      return cachedAllowedMonthFilterKeys;
    }

    if (!Array.isArray(parsed)) {
      cachedAllowedMonthFilterKeys = DEFAULT_ALLOWED_MONTH_FILTER_KEYS;
      cachedAllowedMonthFilterKeysLoadedAt = Date.now();
      return cachedAllowedMonthFilterKeys;
    }

    const keys = Array.from(
      new Set(
        parsed
          .map((item) => item?.filter_option_key)
          .filter((key) => typeof key === 'string' && key.trim() !== '')
          .map((key) => key.trim().toLowerCase())
      )
    );

    if (!keys.length) {
      cachedAllowedMonthFilterKeys = DEFAULT_ALLOWED_MONTH_FILTER_KEYS;
    } else {
      cachedAllowedMonthFilterKeys = keys;
    }
    cachedAllowedMonthFilterKeysLoadedAt = Date.now();
    return cachedAllowedMonthFilterKeys;
  } catch (error) {
    logger.error('Error loading allowed month filter keys from site_settings, using default', {
      error: error.message,
    });
    cachedAllowedMonthFilterKeys = DEFAULT_ALLOWED_MONTH_FILTER_KEYS;
    cachedAllowedMonthFilterKeysLoadedAt = Date.now();
    return cachedAllowedMonthFilterKeys;
  }
};

/**
 * Execute dynamic report based on report_id and filters
 * Endpoint: POST /api/v1/reports/execute
 *
 * Headers:
 *  - email: string (required) - User email address
 *  - request-time: string (optional) - Request timestamp in format yyyy/mm/dd HH:mm:ss (e.g., 2024/01/15 14:30:45)
 *    If not provided, current time will be used
 *
 * Body: Single report object (required)
 *  {
 *    report_key: string (required) - Report key from report_master
 *    filters: object (required) - Query filters
 *      - month: string (required) - e.g. current_month, last_month, 2_months_ago, 6_months_ago, current_quarter, last_quarter, all
 *      - sm, rsm, asm, tm: arrays of position IDs (optional). Empty array or omitted = All; non-empty = filter by those IDs
 *      - division, cluster: arrays of strings (optional). Empty array or omitted = All; non-empty = filter by those codes/values
 *      Example: { month: "last_month", sm: [], rsm: [], asm: [], tm: [50174824], division: [], cluster: [] }
 *  }
 */
export const executeReport = async (req, res) => {
  const path = req.originalUrl || req.path || null;

  // Create request log entry as early as possible
  const logId = await createExecuteReportRequestLog({ req });

  // Helper to log response asynchronously without blocking HTTP response
  const logResponseAsync = (payload, exportJobId = null) => {
    if (!logId) return;
    updateExecuteReportRequestLog({
      logId,
      responseBody: payload,
      exportJobId,
    }).catch((err) => {
      logger.error('Failed to update execute report request log', {
        logId,
        error: err.message,
      });
    });
  };

  try {
    /**
     * Manual header validation - ensures all errors are logged via logResponseAsync
     * Sanitize email header before validation (supports both 'email' and 'user_email')
     */
    // Sanitize email header before validation
    if (req.headers.email) {
      req.headers.email = sanitizeEmailHeader(req.headers.email);
    }

    // Validate email header is present and not empty
    const email = req.headers.email;
    if (!email || typeof email !== 'string' || email.trim().length === 0) {
      const apiPayload = {
        success: false,
        error: {
          message: 'Email header is required and cannot be empty',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'email',
              message: 'Email header is required and cannot be empty',
              type: 'string.empty',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Header validation failed - email header missing or empty', {
        logId,
        requestId: req.requestId,
      });

      // Audit log for missing email header
      auditService
        .log('EMAIL_HEADER_MISSING', 'Email header missing in API request')
        .catch((err) => {
          logger.error('Failed to log audit event EMAIL_HEADER_MISSING', { error: err.message });
        });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      const apiPayload = {
        success: false,
        error: {
          message: 'Email header must be a valid email address',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'email',
              message: 'Email header must be a valid email address',
              type: 'string.email',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Header validation failed - invalid email format', {
        logId,
        requestId: req.requestId,
        email,
      });

      // Audit log for invalid email format
      auditService
        .log('INVALID_EMAIL_FORMAT', `Invalid email format received: ${email}`)
        .catch((err) => {
          logger.error('Failed to log audit event INVALID_EMAIL_FORMAT', { error: err.message });
        });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    /**
     * Manual body validation - ensures all errors are logged via logResponseAsync
     */
    const reportData = req.body;

    // Validate body is an object
    if (!reportData || typeof reportData !== 'object' || Array.isArray(reportData)) {
      const apiPayload = {
        success: false,
        error: {
          message: 'Request body must be an object',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'body',
              message: 'Request body must be an object',
              type: 'object.base',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Body validation failed - body is not an object', {
        logId,
        requestId: req.requestId,
      });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    // Validate report_key exists
    if (!reportData.report_key) {
      const apiPayload = {
        success: false,
        error: {
          message: 'report_key is required in request body',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'report_key',
              message: 'report_key is required in request body',
              type: 'any.required',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Body validation failed - report_key is missing', {
        logId,
        requestId: req.requestId,
      });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    // Validate report_key is a string
    if (typeof reportData.report_key !== 'string') {
      const apiPayload = {
        success: false,
        error: {
          message: 'report_key must be a string',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'report_key',
              message: 'report_key must be a string',
              type: 'string.base',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Body validation failed - report_key is not a string', {
        logId,
        requestId: req.requestId,
      });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    // Validate report_key is not empty after trim
    const trimmedReportKey = reportData.report_key.trim();
    if (trimmedReportKey.length === 0) {
      const apiPayload = {
        success: false,
        error: {
          message: 'report_key cannot be empty',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'report_key',
              message: 'report_key cannot be empty',
              type: 'string.empty',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Body validation failed - report_key is empty', {
        logId,
        requestId: req.requestId,
      });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    // Update report_key with trimmed value
    reportData.report_key = trimmedReportKey;

    // Validate that filters object is present (required for controlled report execution)
    if (reportData.filters === undefined) {
      const apiPayload = {
        success: false,
        error: {
          message: 'filters object is required in request body',
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'filters',
              message: 'filters object is required in request body',
              type: 'any.required',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logger.info('Body validation failed - filters object is missing', {
        logId,
        requestId: req.requestId,
      });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    // Validate filters (should be an object)
    if (reportData.filters !== undefined) {
      if (
        typeof reportData.filters !== 'object' ||
        Array.isArray(reportData.filters) ||
        reportData.filters === null
      ) {
        const apiPayload = {
          success: false,
          error: {
            message: 'filters must be an object',
            code: 'VALIDATION_ERROR',
            details: [
              {
                field: 'filters',
                message: 'filters must be an object',
                type: 'object.base',
              },
            ],
          },
          ...(path && { path }),
          ...(req.requestId && { requestId: req.requestId }),
        };

        logger.info('Body validation failed - filters is not an object', {
          logId,
          requestId: req.requestId,
        });

        logResponseAsync(apiPayload, null);

        return errorResponse(
          res,
          apiPayload.error.message,
          400,
          'VALIDATION_ERROR',
          req.requestId,
          req
        );
      }

      // Validate month filter if provided
      if (reportData.filters.month !== undefined) {
        if (reportData.filters.month === null || reportData.filters.month === '') {
          const apiPayload = {
            success: false,
            error: {
              message: 'month filter cannot be null or empty',
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: 'filters.month',
                  message: 'month filter cannot be null or empty',
                  type: 'string.invalid',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };

          logger.info('Body validation failed - month filter is null or empty', {
            logId,
            requestId: req.requestId,
          });

          logResponseAsync(apiPayload, null);

          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }

        if (typeof reportData.filters.month !== 'string') {
          const apiPayload = {
            success: false,
            error: {
              message: 'month filter must be a string',
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: 'filters.month',
                  message: 'month filter must be a string',
                  type: 'string.base',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };

          logger.info('Body validation failed - month filter is not a string', {
            logId,
            requestId: req.requestId,
          });

          logResponseAsync(apiPayload, null);

          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }

        // Normalize month filter (trim and lowercase)
        const normalizedMonth = String(reportData.filters.month).trim().toLowerCase();
        if (normalizedMonth.length === 0) {
          const apiPayload = {
            success: false,
            error: {
              message: 'month filter cannot be empty',
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: 'filters.month',
                  message: 'month filter cannot be empty',
                  type: 'string.empty',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };

          logger.info('Body validation failed - month filter is empty after trim', {
            logId,
            requestId: req.requestId,
          });

          logResponseAsync(apiPayload, null);

          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }

        // Validate month filter format (alphanumeric and underscores only)
        if (!/^[a-z0-9_]+$/.test(normalizedMonth)) {
          const apiPayload = {
            success: false,
            error: {
              message:
                'Month filter contains invalid characters. Only alphanumeric characters and underscores are allowed',
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: 'filters.month',
                  message:
                    'Month filter contains invalid characters. Only alphanumeric characters and underscores are allowed',
                  type: 'string.pattern.base',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };

          logger.info('Body validation failed - month filter has invalid characters', {
            logId,
            requestId: req.requestId,
            month: reportData.filters.month,
          });

          logResponseAsync(apiPayload, null);

          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }

        const allowedMonthFilterKeys = await loadAllowedMonthFilterKeys();

        // Validate month filter is one of the allowed keys (from site_settings or fallback)
        if (!allowedMonthFilterKeys.includes(normalizedMonth)) {
          const details = [
            {
              field: 'filters.month',
              message: 'Invalid month filter value.',
              type: 'any.only',
            },
          ];

          // Additionally validate report_key so both levels of errors can be surfaced together
          try {
            const reportKeyValidationRecord = await db.ReportMaster.findOne({
              where: {
                key: reportData?.report_key,
                is_active: true,
              },
              attributes: ['key'],
              raw: true,
            });

            if (!reportKeyValidationRecord) {
              const reportKeyName = reportData?.report_key ?? 'unknown';
              details.push({
                field: 'report_key',
                message: `Invalid report key value: '${reportKeyName}'`,
                type: 'INVALID_REPORT_TYPE',
              });
            }
          } catch (validationError) {
            logger.error('Error validating report_key during month filter validation', {
              reportKey: reportData?.report_key,
              error: validationError.message,
              requestId: req.requestId,
            });
          }

          // Decide error message based on whether both month and report_key are invalid
          const hasReportKeyError = details.some((d) => d.field === 'report_key');
          const errorMessage = hasReportKeyError
            ? 'Invalid month filter and report key value.'
            : 'Invalid month filter value.';

          const apiPayload = {
            success: false,
            error: {
              message: errorMessage,
              code: 'VALIDATION_ERROR',
              details,
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };

          logger.info('Body validation failed - month filter value is not allowed', {
            logId,
            requestId: req.requestId,
            month: reportData.filters.month,
          });

          logResponseAsync(apiPayload, null);

          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }

        // Update with normalized value
        reportData.filters.month = normalizedMonth;
      }

      // Validate and normalize hierarchy filters: ih, vh, dh, nsm, sm, rsm, asm, tm (optional arrays of position IDs)
      // Empty array = "All" (do not apply filter); non-empty = apply filter with those IDs
      const hierarchyFilterKeys = ['ih', 'vh', 'dh', 'nsm', 'sm', 'rsm', 'asm', 'tm'];
      for (const key of hierarchyFilterKeys) {
        const val = reportData.filters[key];
        if (val === undefined || val === null) {
          reportData.filters[key] = [];
          continue;
        }
        if (!Array.isArray(val)) {
          const apiPayload = {
            success: false,
            error: {
              message: `${key} filter must be an array`,
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: `${key}`,
                  message: `${key} filter must be an array (use [] for All)`,
                  type: 'array.base',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };
          logger.info(`Body validation failed - filters.${key} is not an array`, {
            logId,
            requestId: req.requestId,
          });
          logResponseAsync(apiPayload, null);
          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }
        // Allow only numbers or numeric strings (position IDs). Store as strings so DB
        // varchar columns (e.g. pc_hierarchy alignment IDs) avoid "character varying = integer".
        const normalized = [];
        for (let i = 0; i < val.length; i++) {
          const item = val[i];
          const num = typeof item === 'number' && Number.isFinite(item) ? item : Number(item);
          if (Number.isNaN(num) || !Number.isFinite(num)) {
            const apiPayload = {
              success: false,
              error: {
                message: `${key} filter must contain only numbers or numeric strings`,
                code: 'VALIDATION_ERROR',
                details: [
                  {
                    field: `${key}`,
                    message: `${key} filter must contain only numbers or numeric strings`,
                    type: 'number.base',
                  },
                ],
              },
              ...(path && { path }),
              ...(req.requestId && { requestId: req.requestId }),
            };
            logger.info(`Body validation failed - filters.${key} has invalid element`, {
              logId,
              requestId: req.requestId,
              key,
              index: i,
            });
            logResponseAsync(apiPayload, null);
            return errorResponse(
              res,
              apiPayload.error.message,
              400,
              'VALIDATION_ERROR',
              req.requestId,
              req
            );
          }
          normalized.push(String(num));
        }
        reportData.filters[key] = normalized;
      }

      // Validate and normalize division & cluster filters (optional arrays of strings). Empty = "All"
      const divisionClusterKeys = ['division', 'cluster'];
      for (const key of divisionClusterKeys) {
        const val = reportData.filters[key];
        if (val === undefined || val === null) {
          reportData.filters[key] = [];
          continue;
        }
        if (!Array.isArray(val)) {
          const apiPayload = {
            success: false,
            error: {
              message: `${key} filter must be an array`,
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: `${key}`,
                  message: `${key} filter must be an array (use [] for All)`,
                  type: 'array.base',
                },
              ],
            },
            ...(path && { path }),
            ...(req.requestId && { requestId: req.requestId }),
          };
          logger.info(`Body validation failed - filters.${key} is not an array`, {
            logId,
            requestId: req.requestId,
          });
          logResponseAsync(apiPayload, null);
          return errorResponse(
            res,
            apiPayload.error.message,
            400,
            'VALIDATION_ERROR',
            req.requestId,
            req
          );
        }
        const normalized = val
          .map((item) => (item != null ? String(item).trim() : ''))
          .filter((s) => s.length > 0);
        reportData.filters[key] = normalized;
      }
    }

    logger.info('Executing report request', {
      email,
      reportKey: reportData.report_key,
      requestId: req.requestId,
      hasFilters: !!reportData.filters,
      requestTime: Date.now(),
    });

    // Audit log for report request initiated (before job_id is available, will be updated later if needed)
    const filtersStr = reportData.filters ? JSON.stringify(reportData.filters) : '{}';
    auditService
      .log(
        'REPORT_REQUEST_INITIATED',
        `Report ${reportData.report_key} request initiated by ${email} with filter options as ${filtersStr} with job id N/A`
      )
      .catch((err) => {
        logger.error('Failed to log audit event REPORT_REQUEST_INITIATED', { error: err.message });
      });

    let reportMasterRecord = null;
    try {
      reportMasterRecord = await db.ReportMaster.findOne({
        where: {
          key: reportData?.report_key,
          is_active: true,
        },
        attributes: ['key', 'title', 'last_gbq_data_sync_date'],
        raw: true,
      });
    } catch (error) {
      logger.error('Error validating report_key against report_master', {
        reportKey: reportData?.report_key,
        resolvedKey: reportData.report_key,
        error: error.message,
        requestId: req.requestId,
      });

      const apiPayload = {
        success: false,
        error: {
          message: 'Error validating report_key against report configuration',
          code: 'INTERNAL_ERROR',
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        500,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    if (!reportMasterRecord) {
      logger.warn('Requested report_key not found or inactive in report_master', {
        reportKey: reportData?.report_key,
        resolvedKey: reportData.report_key,
        requestId: req.requestId,
      });

      const reportKeyName = reportData?.report_key ?? 'unknown';
      const apiPayload = {
        success: false,
        error: {
          message: `Invalid report key value: '${reportKeyName}'`,
          code: 'INVALID_REPORT_TYPE',
          details: [
            {
              field: 'report_key',
              message: `Invalid report key value: '${reportKeyName}'`,
              type: 'INVALID_REPORT_TYPE',
            },
          ],
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        400,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    /**
     * Validate that the user is authorized to execute this report based on
     * UserGroupReportMapping (same logic as getReports).
     * If mapping is missing, return 403 Forbidden.
     */
    let role;
    let hierarchy = null;

    // First, try admin role resolution (does not throw if not admin)
    const adminResult = await astraReportService.getAdminPositionFromEmail(email);
    if (adminResult?.role) {
      role = adminResult.role;
      hierarchy = { ...adminResult };
      delete hierarchy.role;
      logger.info('User is admin for execute report', {
        email,
        role,
        report_key: reportMasterRecord.key,
        requestId: req.requestId,
      });
    }

    // If not admin, resolve normal user role (scoped by filters.month for hierarchy time_key when provided)
    if (!role) {
      const monthFilter =
        reportData.filters?.month != null && String(reportData.filters.month).trim() !== ''
          ? String(reportData.filters.month).trim().toLowerCase()
          : null;
      const userResult = await astraReportService.getPositionFromEmail(email, monthFilter);
      role = userResult?.role;
      hierarchy = userResult ? { ...userResult } : null;
      if (hierarchy && hierarchy.role) {
        delete hierarchy.role;
      }
      logger.info('User role resolved for execute report', {
        email,
        role,
        report_key: reportMasterRecord.key,
        requestId: req.requestId,
      });
    }

    // If role still not resolved, let the global catch handle hierarchy errors
    if (!role) {
      throw new Error(
        `Unable to identify the role for user '${email}'. Please contact your administrator to verify your account configuration.`
      );
    }

    // Check UserGroupReportMapping for this role and report_key
    const mapping = await db.UserGroupReportMapping.findOne({
      where: {
        group_name: role,
        report_key: reportMasterRecord.key,
        is_active: true,
      },
      raw: true,
    });

    if (!mapping) {
      logger.warn('User is not authorized to access this report based on group mapping', {
        email,
        role,
        report_key: reportMasterRecord.key,
        requestId: req.requestId,
      });

      const apiPayload = {
        success: false,
        error: {
          message: 'User is not authorized to access this report.',
          code: 'FORBIDDEN',
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      // Audit log for unauthorized access
      auditService
        .log(
          'UNAUTHORIZED_ACCESS',
          `User ${email} is not authorized to access report ${reportMasterRecord.key}`
        )
        .catch((err) => {
          logger.error('Failed to log audit event UNAUTHORIZED_ACCESS', { error: err.message });
        });

      logResponseAsync(apiPayload, null);

      return errorResponse(
        res,
        apiPayload.error.message,
        403,
        apiPayload.error.code,
        req.requestId,
        req
      );
    }

    const isAdmin = role === 'ADMIN';

    const data = await executeReportService({
      email,
      // Pass the normalized / DB-backed key to the service
      reportKey: reportMasterRecord.key,
      filters: reportData.filters || {},
      context: {
        role,
        hierarchy,
        isAdmin,
      },
    });

    // Use last_gbq_data_sync_date from resolved report_master record
    const lastGbqDataSyncDateRaw = reportMasterRecord?.last_gbq_data_sync_date || null;

    // Format last_gbq_data_sync_date to yyyy-mm-dd format
    const lastGbqDataSyncDate = lastGbqDataSyncDateRaw
      ? dayjs(lastGbqDataSyncDateRaw).format('YYYY-MM-DD')
      : null;

    // Calculate is_latest_data_synced
    // Compare report's sync date (date only) with current date
    let isLatestDataSynced = false;
    if (lastGbqDataSyncDateRaw) {
      const currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);
      const reportSyncDate = new Date(lastGbqDataSyncDateRaw);
      reportSyncDate.setHours(0, 0, 0, 0);
      isLatestDataSynced = reportSyncDate.getTime() === currentDate.getTime();
    }

    if (data?.status?.toLowerCase() === 'completed') {
      if (data?.is_data_available) {
        const response = {
          report_key: reportData.report_key,
          execution_type: data?.executionType || 'FAST',
          file_name: data?.fileName || null,
          sharepoint_url: data?.sharepointUrl || null,
          job_id: data?.job_id,
          status: data?.status,
          is_data_available: data?.is_data_available || false,
          last_sync_date: lastGbqDataSyncDate,
          is_latest_data_synced: isLatestDataSynced,
        };

        const apiPayload = {
          success: true,
          message: 'Report generated successfully',
          data: response,
          ...(path && { path }),
          ...(req.requestId && { requestId: req.requestId }),
        };

        // Audit log for fast path job completed
        const executionType = data?.executionType || 'FAST';
        if (executionType === 'FAST') {
          auditService
            .log(
              'FAST_PATH_JOB_COMPLETED',
              `Report ${reportData.report_key} executed via fast path for user ${email}`
            )
            .catch((err) => {
              logger.error('Failed to log audit event FAST_PATH_JOB_COMPLETED', {
                error: err.message,
              });
            });
        }

        if (executionType === 'CACHE') {
          auditService
            .log(
              'CACHE_PATH_JOB_COMPLETED',
              `Report ${reportData.report_key} executed via cache path for user ${email}`
            )
            .catch((err) => {
              logger.error('Failed to log audit event CACHE_PATH_JOB_COMPLETED', {
                error: err.message,
              });
            });
        }

        const httpResponse = successResponse(
          res,
          apiPayload.data,
          200,
          req.requestId,
          req,
          apiPayload.message
        );

        logResponseAsync(apiPayload, response.job_id || null);

        return httpResponse;
      } else {
        const response = {
          report_key: reportData.report_key,
          execution_type: data?.executionType || 'FAST',
          file_name: data?.fileName || null,
          sharepoint_url: data?.sharepointUrl || null,
          job_id: data?.job_id,
          status: data?.status,
          is_data_available: data?.is_data_available || false,
          last_sync_date: lastGbqDataSyncDate,
          is_latest_data_synced: isLatestDataSynced,
        };
        const apiPayload = {
          success: false,
          error: {
            message: `Report data is not available for ${reportMasterRecord?.title ?? ''} with the applied ${formatMonthFilterName(reportData?.filters?.month ?? '')} filter.`,
            code: 'NO_DATA_FOUND',
          },
          data: response,
          ...(path && { path }),
          ...(req.requestId && { requestId: req.requestId }),
        };

        logResponseAsync(apiPayload, response.job_id || null);

        return res.status(404).json(apiPayload);
      }
    } else {
      const response = {
        report_key: reportData.report_key,
        execution_type: data?.executionType || 'SLOW',
        file_name: data?.file_name || null,
        sharepoint_url: data?.sharepoint_url || null,
        job_id: data?.job_id || null,
        status: data?.status,
        is_data_available: data?.is_data_available || false,
        last_sync_date: lastGbqDataSyncDate,
        is_latest_data_synced: isLatestDataSynced,
      };
      const apiPayload = {
        success: false,
        error: {
          message:
            'Thanks for your patience—this report is taking a bit longer to generate as we process the data. We’ll let you know as soon as it’s ready.',
          code: 'UNPROCESSABLE_ENTITY',
        },
        data: response,
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      // Audit log for slow path selected
      auditService
        .log(
          'SLOW_PATH_SELECTED',
          `Slow path execution selected for report ${reportData.report_key}`
        )
        .catch((err) => {
          logger.error('Failed to log audit event SLOW_PATH_SELECTED', { error: err.message });
        });

      logResponseAsync(apiPayload, response.job_id || null);

      return res.status(422).json(apiPayload);
    }
  } catch (error) {
    logger.error('Error executing report - controller catch', {
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
      email: req.headers.email,
      reportKey: req.body?.report_key,
    });

    // Determine appropriate error message and status code based on error type
    let statusCode = 500;
    let errorMessage = 'An error occurred while executing the report';
    let errorCode = 'INTERNAL_ERROR';

    // User hierarchy errors (user not found, role not identified)
    if (
      error.message.includes('not found in the system hierarchy') ||
      error.message.includes('Unable to identify the role') ||
      error.message.includes('contact your administrator')
    ) {
      // Align with GET /reports behavior: treat missing hierarchy as 401 Unauthorized
      statusCode = 401;
      // Do not leak hierarchy details; use a generic unauthorized message
      errorMessage = 'User is not authorized to access reports.';
      errorCode = 'UNAUTHORIZED';
      logger.info('User hierarchy error in report execution', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: 'USER_NOT_FOUND',
        message: error.message,
      });

      // Audit log: unauthorized access to reports
      auditService
        .log(
          'UNAUTHORIZED_ACCESS',
          `Unauthorized access in report execution by ${req.headers.email || 'unknown user'} for report ${req.body?.report_key || 'N/A'} (requestId: ${req.requestId || 'N/A'})`
        )
        .catch((err) => {
          logger.error('Failed to log audit event UNAUTHORIZED_ACCESS', { error: err.message });
        });
    }
    // Max records exceeded (report contains too many records, apply filters)
    else if (error.message.includes('more than') && error.message.includes('records')) {
      statusCode = 422;
      errorMessage = error.message;
      errorCode = 'UNPROCESSABLE_ENTITY';
      logger.info('Max records exceeded in report execution', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: 'MAX_RECORDS_EXCEEDED',
        message: errorMessage,
      });

      const reportKey = req.body?.report_key ?? null;

      const apiPayload = {
        success: false,
        error: {
          message: errorMessage,
          code: errorCode,
        },
        ...(path && { path }),
        ...(req.requestId && { requestId: req.requestId }),
      };

      auditService
        .log('SLOW_PATH_SELECTED', `Slow path / max records exceeded for report ${reportKey}`)
        .catch((err) => {
          logger.error('Failed to log audit event SLOW_PATH_SELECTED', { error: err.message });
        });

      logResponseAsync(apiPayload, null);

      return res.status(422).json(apiPayload);
    }
    // Validation errors (missing required fields)
    else if (error.message.includes('required') || error.message.includes('must be')) {
      statusCode = 400;
      errorMessage = error.message;
      errorCode = 'VALIDATION_ERROR';
      logger.info('Validation error in report execution', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: 'VALIDATION_ERROR',
        message: errorMessage,
      });

      // Audit log: invalid request / validation failure
      auditService
        .log(
          'INVALID_REQUEST',
          `Validation error in report execution for report ${req.body?.report_key || 'N/A'} and user ${req.headers.email || 'N/A'}: ${errorMessage} (requestId: ${req.requestId || 'N/A'})`
        )
        .catch((err) => {
          logger.error('Failed to log audit event INVALID_REQUEST', { error: err.message });
        });
    }
    // Unsupported report type or export job errors
    else if (
      error.message.includes('Unsupported report_id') ||
      error.message.includes('Export job') ||
      error.message.includes('failed')
    ) {
      statusCode = 400;
      errorMessage = error.message; // Already user-friendly
      errorCode = error.message.includes('Unsupported')
        ? 'INVALID_REPORT_TYPE'
        : 'EXPORT_JOB_ERROR';
      logger.info('Report type or export job error', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: errorCode,
        message: errorMessage,
      });

      // Audit log: report type / export job related failure
      auditService
        .log(
          'API_FAILURE',
          `Report type or export job error for report ${req.body?.report_key || 'N/A'} and user ${req.headers.email || 'N/A'}: ${errorMessage} (requestId: ${req.requestId || 'N/A'})`
        )
        .catch((err) => {
          logger.error('Failed to log audit event API_FAILURE', { error: err.message });
        });
    }
    // Database connection errors
    else if (
      error.message.includes('Database connection error') ||
      error.message.includes('database') ||
      error.message.includes('connection')
    ) {
      statusCode = 503;
      errorMessage = error.message.includes('Database connection error')
        ? error.message
        : 'Database connection error. Please try again later.';
      errorCode = 'DATABASE_ERROR';
      logger.info('Database error in report execution', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: 'DATABASE_ERROR',
        message: errorMessage,
      });

      // Audit log: database connectivity / query failure
      auditService
        .log(
          'API_FAILURE',
          `Database error in report execution for report ${req.body?.report_key || 'N/A'} and user ${req.headers.email || 'N/A'}: ${errorMessage} (requestId: ${req.requestId || 'N/A'})`
        )
        .catch((err) => {
          logger.error('Failed to log audit event API_FAILURE', { error: err.message });
        });
    }
    // Unexpected errors
    else {
      statusCode = 500;
      errorMessage = error.message.includes('An unexpected error occurred')
        ? error.message
        : 'An unexpected error occurred while processing your report request. Please try again later.';
      errorCode = 'INTERNAL_ERROR';
      logger.info('Unexpected error in report execution', {
        requestId: req.requestId,
        email: req.headers.email,
        reportKey: req.body?.report_key,
        errorType: 'INTERNAL_ERROR',
        message: errorMessage,
      });

      // Audit log for internal error
      auditService
        .log(
          'INTERNAL_ERROR',
          `System error occurred while processing request for report ${req.body?.report_key || 'N/A'} and user ${req.headers.email || 'N/A'}: ${errorMessage} (requestId: ${req.requestId || 'N/A'})`
        )
        .catch((err) => {
          logger.error('Failed to log audit event INTERNAL_ERROR', { error: err.message });
        });
    }

    const apiPayload = {
      success: false,
      error: {
        message: errorMessage,
        code: errorCode,
      },
      ...(path && { path }),
      ...(req.requestId && { requestId: req.requestId }),
    };

    logResponseAsync(apiPayload, null);

    return errorResponse(res, errorMessage, statusCode, errorCode, req.requestId, req);
  }
};
