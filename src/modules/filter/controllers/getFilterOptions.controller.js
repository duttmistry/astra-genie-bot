/**
 * Get filter options controller
 * Returns options for the given field_name (IH, VH, DH, NSM, SM, RSM, ASM, TM, CLUSTER, DIVISION).
 * Requires user_email header and validates role-based access per hierarchy filter rules.
 */
import { successResponse, errorResponse } from '../../../utils/response.js';
import * as filterService from '../services/filter.service.js';
import * as astraReportService from '../../reports/services/astra-report.service.js';
import { getHierarchyFilterOptions } from '../../../utils/hierarchy-filters.util.js';
import auditService from '../../../utils/audit.service.js';
import logger from '../../../utils/logger.js';

/** Role-wise filter access. Hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM */
const ROLE_FILTER_ACCESS = {
  ADMIN: ['ih', 'vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  IH: ['ih', 'vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm'],
  VH: ['vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm'],
  DH: ['dh', 'nsm', 'sm', 'asm', 'rsm', 'tm'],
  NSM: ['nsm', 'sm', 'asm', 'rsm', 'tm'],
  SM: ['sm', 'asm', 'rsm', 'tm'],
  RSM: ['asm', 'rsm', 'tm'],
  ASM: ['tm'],
  PSR: [],
  TM: [],
};

/**
 * GET /filters/options
 * Requires user_email header. Validates role and field_name access per hierarchy.
 * @param {Object} req - Express request
 * @param {Object} req.filterParams - Set by validator: { field_name, search_value }
 * @param {string} req.headers.user_email - Required; used for role resolution
 */
export const getFilterOptions = async (req, res) => {
  const startTime = Date.now();
  const { field_name, search_value, bodyFilters } = req.filterParams || {};
  const userEmail = req.headers?.user_email?.trim();

  // Validate user_email header is present and not empty
  if (
    !userEmail ||
    typeof req.headers.user_email !== 'string' ||
    req.headers.user_email.trim() === ''
  ) {
    logger.info('Filter options: user_email header missing or empty', { requestId: req.requestId });
    await auditService.log(
      'FILTER_VALIDATION_FAILED',
      'Filter options request failed: user_email header is required'
    );
    return errorResponse(
      res,
      'user_email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      req.requestId,
      req
    );
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(userEmail)) {
    logger.info('Filter options: invalid email format', { userEmail, requestId: req.requestId });
    await auditService.log(
      'FILTER_VALIDATION_FAILED',
      `Filter options request failed: invalid email format for ${userEmail}`
    );
    return errorResponse(
      res,
      'user_email header must be a valid email address',
      400,
      'VALIDATION_ERROR',
      req.requestId,
      req
    );
  }

  try {
    // Month filter for hierarchy time_key scope (required in body; validated by filterOptionsBodySchema)
    const monthFilter =
      bodyFilters?.month != null ? String(bodyFilters.month).trim().toLowerCase() : '';
    if (!monthFilter) {
      logger.info('Filter options: month is required in body', { requestId: req.requestId });
      await auditService.log(
        'FILTER_VALIDATION_FAILED',
        'Filter options request failed: month is required in request body'
      );
      return errorResponse(res, 'month is required', 400, 'VALIDATION_ERROR', req.requestId, req);
    }

    // Resolve role and scope in one call (ADMIN: no whereClause; others: PCHierarchy scoped by email + time_key)
    let role;
    let hierarchyWhereClause = {};
    try {
      const scope = await astraReportService.getRoleAndScopeForFilters(userEmail, monthFilter);
      role = scope.role;
      hierarchyWhereClause = scope.whereClause ?? {};
    } catch (scopeErr) {
      logger.warn('Filter options: user role/scope could not be resolved', {
        userEmail,
        requestId: req.requestId,
        error: scopeErr?.message,
      });
      await auditService.log(
        'UNAUTHORIZED_ACCESS',
        `Filter options: user ${userEmail} not in hierarchy or role not identified`
      );
      return errorResponse(
        res,
        'User is not authorized to access filter options.',
        401,
        'UNAUTHORIZED',
        req.requestId,
        req
      );
    }

    // Check if field_name is allowed for this role
    const roleUpper = role.toUpperCase();
    const allowedFields = ROLE_FILTER_ACCESS[roleUpper] ?? [];
    const fieldNameLower = (field_name || '').toString().toLowerCase();
    let isAllowed = allowedFields.includes(fieldNameLower);
    if (!isAllowed && fieldNameLower === 'division') {
      try {
        const hierarchyFilters = await getHierarchyFilterOptions(userEmail, monthFilter);
        const options =
          fieldNameLower === 'division'
            ? (hierarchyFilters?.division ?? [])
            : (hierarchyFilters?.cluster ?? []);
        isAllowed = Array.isArray(options) && options.length > 1;
      } catch (filterErr) {
        logger.warn('Filter options: failed to resolve dynamic access for division', {
          userEmail,
          field_name,
          requestId: req.requestId,
          error: filterErr?.message,
        });
      }
    }

    if (!isAllowed) {
      logger.warn('Filter options: field_name not allowed for role', {
        userEmail,
        role,
        field_name,
        requestId: req.requestId,
      });
      await auditService.log(
        'FORBIDDEN',
        `Filter options: user ${userEmail} (${role}) attempted to access field ${field_name}`
      );
      return errorResponse(
        res,
        'User is not authorized to access this filter field.',
        403,
        'FORBIDDEN',
        req.requestId,
        req
      );
    }

    const options = await filterService.getFilterOptions(
      field_name,
      search_value,
      hierarchyWhereClause,
      bodyFilters,
      roleUpper
    );

    const description = `Filter options requested for field_name ${field_name} with search_value ${search_value ?? 'none'} by ${userEmail} (${role})`;
    await auditService.log('FILTER_OPTIONS_REQUESTED', description);

    logger.info('Filter options returned', {
      field_name,
      role,
      optionCount: options.length,
      duration: `${Date.now() - startTime}ms`,
      requestId: req.requestId,
    });

    return successResponse(
      res,
      { field_name, options },
      200,
      req.requestId,
      req,
      'Filter options retrieved successfully'
    );
  } catch (error) {
    const isInvalidDivisionInput =
      error?.original?.code === '22P02' ||
      (error?.message && /invalid input syntax for type integer/i.test(error.message));

    if (isInvalidDivisionInput) {
      logger.warn('Filter options: invalid division input (expected numeric codes)', {
        field_name,
        userEmail,
        requestId: req.requestId,
      });
      return errorResponse(
        res,
        'Division filter expects numeric division codes. Please use valid division codes from the filter options.',
        400,
        'INVALID_DIVISION_INPUT',
        req.requestId,
        req
      );
    }

    logger.error('Error getting filter options', {
      field_name,
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
    });

    return errorResponse(
      res,
      error.message || 'An error occurred while retrieving filter options',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};
