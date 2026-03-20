/**
 * Audit Logging Service
 * Centralized service for logging audit events to the database
 *
 * Usage:
 * import auditService from '../utils/audit.service.js';
 *
 * // Log an event with description passed directly
 * await auditService.log('USER_VALIDATED', 'User user@example.com validated with role ADMIN');
 *
 * // Or use the action value only (will use default description from config)
 * await auditService.log('USER_VALIDATED');
 */

import db from '../models/index.js';
import { getAuditEvent } from '../config/audit-events.config.js';
import logger from './logger.js';

const { AuditLogs } = db;

/**
 * Log an audit event to the database
 * @param {string} actionValue - Action value from AUDIT_EVENTS config (e.g., 'USER_VALIDATED')
 * @param {string} description - Description string (optional, if not provided, uses default from config)
 * @returns {Promise<Object>} Created audit log record
 */
export const logAuditEvent = async (actionValue, description = null) => {
  try {
    // Get event configuration
    const eventConfig = getAuditEvent(actionValue);

    if (!eventConfig) {
      logger.warn(`Audit event not found: ${actionValue}`, { actionValue });
      return null;
    }

    // Use provided description or default from config
    const finalDescription = description || eventConfig.description_template;

    // Create audit log record
    const auditLog = await AuditLogs.create({
      event_name: eventConfig.event_name,
      action_value: eventConfig.action_value,
      description: finalDescription,
      category: eventConfig.category,
      severity: eventConfig.severity,
      typical_outcome: eventConfig.typical_outcome,
      logged_at: new Date(),
    });

    // Log to application logger for debugging
    logger.debug('Audit log created', {
      actionValue,
      auditLogId: auditLog.id,
      description: finalDescription,
    });

    return auditLog;
  } catch (error) {
    // Don't throw errors - audit logging should not break the application
    // Log the error but continue execution
    logger.error('Failed to create audit log', {
      actionValue,
      error: error.message,
      stack: error.stack,
      description,
    });

    return null;
  }
};

/**
 * Log multiple audit events in batch (for performance)
 * @param {Array} events - Array of { actionValue, description } objects
 * @returns {Promise<Array>} Array of created audit log records
 */
export const logAuditEventsBatch = async (events = []) => {
  try {
    const auditLogs = [];

    for (const event of events) {
      const { actionValue, description = null } = event;
      const log = await logAuditEvent(actionValue, description);
      if (log) {
        auditLogs.push(log);
      }
    }

    return auditLogs;
  } catch (error) {
    logger.error('Failed to create batch audit logs', {
      error: error.message,
      stack: error.stack,
      eventCount: events.length,
    });

    return [];
  }
};

/**
 * Default export for convenience
 */
const auditService = {
  log: logAuditEvent,
  logBatch: logAuditEventsBatch,
};

export default auditService;
