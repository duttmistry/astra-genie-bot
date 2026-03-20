/**
 * Default Filters Service
 * Handles default filter data operations
 */
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import * as astraReportService from '../../reports/services/astra-report.service.js';
import { Op } from 'sequelize';
import { normalizeEmail, emailWhere } from '../../../utils/astra-report.util.js';

/**
 * Validate user exists and is authorized (admin_users or pc_hierarchy)
 * @param {string} email - User email
 * @returns {Promise<Object>} User role information or null if not found
 */
export const validateUser = async (email) => {
  try {
    // Check if user is admin
    const adminResult = await astraReportService.getAdminPositionFromEmail(email);
    if (adminResult?.role) {
      return { role: adminResult.role, isAdmin: true };
    }

    // Check if user is in hierarchy
    try {
      const userResult = await astraReportService.getPositionFromEmail(email);
      if (userResult?.role) {
        return { role: userResult.role, isAdmin: false };
      }
    } catch (error) {
      if (error.message === 'User not found in hierarchy') {
        return null;
      }
      throw error;
    }

    return null;
  } catch (error) {
    logger.error('Error validating user', {
      email,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

/**
 * Check if user has access to a specific report
 * @param {string} email - User email
 * @param {string} reportKey - Report key
 * @returns {Promise<boolean>} True if user has access, false otherwise
 */
export const checkUserReportAccess = async (email, reportKey) => {
  try {
    // Get user role
    const userInfo = await validateUser(email);
    if (!userInfo) {
      return false;
    }

    const { role } = userInfo;

    // Check if report exists and is active
    const report = await db.ReportMaster.findOne({
      where: {
        key: reportKey,
        is_active: true,
      },
    });

    if (!report) {
      return false;
    }

    // Check if user's role has access to this report
    const mapping = await db.UserGroupReportMapping.findOne({
      where: {
        group_name: role,
        report_key: reportKey,
        is_active: true,
      },
    });

    return !!mapping;
  } catch (error) {
    logger.error('Error checking user report access', {
      email,
      reportKey,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

/**
 * Get all active reports with default filters for a user
 * Only returns reports assigned to the user's role
 * @param {string} email - User email
 * @returns {Promise<Array>} Array of reports with default filters
 */
export const getAllDefaultFilters = async (email) => {
  try {
    const normalizedEmail = normalizeEmail(email);

    // Get user role to filter reports by role access
    const userInfo = await validateUser(normalizedEmail);
    if (!userInfo) {
      logger.warn('User not found for default filters', {
        email,
      });
      return Promise.resolve([]);
    }

    const { role } = userInfo;

    // Get report keys assigned to this role
    const userGroupReportMapping = await db.UserGroupReportMapping.findAll({
      where: {
        group_name: role,
        is_active: true,
      },
      attributes: ['report_key'],
      raw: true,
    });

    if (!userGroupReportMapping || userGroupReportMapping.length === 0) {
      logger.info('No report mappings found for role', {
        email,
        role,
      });
      return Promise.resolve([]);
    }

    const reportKeys = userGroupReportMapping.map((mapping) => mapping.report_key);

    // Get only active reports assigned to this role
    const reports = await db.ReportMaster.findAll({
      where: {
        key: {
          [Op.in]: reportKeys,
        },
        is_active: true,
      },
      attributes: ['key'],
      raw: true,
    });

    // Get all default filters for this user (only for reports they have access to)
    const defaultFilters = await db.DefaultFilters.findAll({
      where: {
        [Op.and]: [
          emailWhere('user_email', normalizedEmail),
          {
            report_key: {
              [Op.in]: reportKeys, // Only get filters for accessible reports
            },
          },
        ],
      },
      attributes: ['report_key', 'filters'],
      raw: true,
    });

    // Create a map of report_key -> filters
    const filtersMap = {};
    defaultFilters.forEach((df) => {
      filtersMap[df.report_key] = df.filters;
    });

    // Build response with only assigned reports, including those without default filters
    const result = reports.map((report) => ({
      report_key: report.key,
      default_filters: filtersMap[report.key] || {},
    }));

    logger.info('Default filters retrieved for user', {
      email: normalizedEmail,
      role,
      reportCount: result.length,
      reportsWithFilters: Object.keys(filtersMap).length,
    });

    return Promise.resolve(result);
  } catch (error) {
    logger.error('Error getting all default filters', {
      email,
      error: error.message,
      stack: error.stack,
    });
    return Promise.reject(error);
  }
};

/**
 * Upsert default filter for a user and report
 * @param {string} email - User email
 * @param {string} reportKey - Report key
 * @param {Object} filters - Filter object
 * @returns {Promise<Object>} Created or updated default filter record
 */
export const upsertDefaultFilter = async (email, reportKey, filters) => {
  try {
    const normalizedEmail = normalizeEmail(email);

    // Check if record exists
    const existing = await db.DefaultFilters.findOne({
      where: {
        [Op.and]: [
          emailWhere('user_email', normalizedEmail),
          {
            report_key: reportKey,
          },
        ],
      },
    });

    if (existing) {
      // Update existing record
      await existing.update({ filters });
      return Promise.resolve({ ...existing.toJSON(), filters, wasCreated: false });
    } else {
      // Create new record
      const newRecord = await db.DefaultFilters.create({
        user_email: normalizedEmail,
        report_key: reportKey,
        filters,
      });
      return Promise.resolve({ ...newRecord.toJSON(), wasCreated: true });
    }
  } catch (error) {
    logger.error('Error upserting default filter', {
      email,
      reportKey,
      error: error.message,
      stack: error.stack,
    });
    return Promise.reject(error);
  }
};

/**
 * Delete default filter by ID
 * @param {number} id - Default filter ID
 * @param {string} email - User email (for validation)
 * @returns {Promise<Object>} Deleted record information
 */
export const deleteDefaultFilter = async (id, email) => {
  try {
    const normalizedEmail = normalizeEmail(email);
    // First check if the record exists (by id only)
    const record = await db.DefaultFilters.findByPk(id);

    if (!record) {
      return Promise.reject(new Error('Default filter not found'));
    }

    // Check if the record belongs to the requesting user (case-insensitive)
    if (normalizeEmail(record.user_email) !== normalizedEmail) {
      return Promise.reject(new Error('Default filter belongs to another user'));
    }

    const reportKey = record.report_key;

    // Delete the record
    await record.destroy();

    return Promise.resolve({ id, report_key: reportKey });
  } catch (error) {
    logger.error('Error deleting default filter', {
      id,
      email,
      error: error.message,
      stack: error.stack,
    });
    return Promise.reject(error);
  }
};

/**
 * Validate report exists and is active
 * @param {string} reportKey - Report key
 * @returns {Promise<boolean>} True if report exists and is active
 */
export const validateReport = async (reportKey) => {
  try {
    const report = await db.ReportMaster.findOne({
      where: {
        key: reportKey,
        is_active: true,
      },
    });

    return Promise.resolve(!!report);
  } catch (error) {
    logger.error('Error validating report', {
      reportKey,
      error: error.message,
      stack: error.stack,
    });
    return Promise.reject(error);
  }
};
