/**
 * Audit Events Configuration
 * Centralized configuration for all audit log events
 *
 * To add a new event:
 * 1. Add a new entry in AUDIT_EVENTS object
 * 2. Use the action_value in auditService.log() calls
 *
 * Usage:
 * await auditService.log('USER_VALIDATED', 'User user@example.com validated with role ADMIN');
 *
 * Event structure:
 * - event_name: Human-readable event name
 * - action_value: Unique identifier for the event (used for filtering/searching)
 * - description_template: Default description (used if description not provided in log call)
 * - category: Event category (Authentication, Authorization, Data Access, etc.)
 * - severity: INFO, WARNING, CRITICAL
 * - typical_outcome: SUCCESS, FAILURE, VIOLATION
 */

export const AUDIT_EVENTS = {
  // Authentication Events
  INITIATE_BOT: {
    event_name: 'Bot conversation initiated',
    action_value: 'INITIATE_BOT',
    description_template: 'Bot initiated conversation for [Email]',
    category: 'Authentication',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  USER_VALIDATED: {
    event_name: 'User validation success',
    action_value: 'USER_VALIDATED',
    description_template: 'User [Email] Validated with Role [Role]',
    category: 'Authentication',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  UNAUTHORIZED_ACCESS: {
    event_name: 'Unauthorized access',
    action_value: 'UNAUTHORIZED_ACCESS',
    description_template: 'Unauthorized access by [Email]',
    category: 'Authentication',
    severity: 'CRITICAL',
    typical_outcome: 'VIOLATION',
  },

  API_FAILURE: {
    event_name: 'API error',
    action_value: 'API_FAILURE',
    description_template: 'API Error: [Error Message]',
    category: 'Authentication',
    severity: 'WARNING',
    typical_outcome: 'FAILURE',
  },

  // Reports Events
  REPORTS_FETCHED: {
    event_name: 'Reports fetched successfully',
    action_value: 'REPORTS_FETCHED',
    description_template: 'Reports fetched successfully for [Email] with Role [Role]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  REPORTS_NOT_AVAILABLE: {
    event_name: 'No reports available',
    action_value: 'REPORTS_NOT_AVAILABLE',
    description_template: 'No reports available for [Email] with Role [Role]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  // Default Filters Events
  DEFAULT_FILTER_SAVED: {
    event_name: 'Default Filter Saved',
    action_value: 'DEFAULT_FILTER_SAVED',
    description_template: 'Default filter saved for report [report_key] with [filters] by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  DEFAULT_FILTER_UPDATED: {
    event_name: 'Default Filter Updated',
    action_value: 'DEFAULT_FILTER_UPDATED',
    description_template:
      'Default filter updated for report [report_key] with [filters] by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  DEFAULT_FILTER_DELETED: {
    event_name: 'Default Filter Deleted',
    action_value: 'DEFAULT_FILTER_DELETED',
    description_template: 'Default filter deleted for report [report_key] by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  INVALID_REQUEST: {
    event_name: 'Invalid Request',
    action_value: 'INVALID_REQUEST',
    description_template: 'Invalid default filter input or unauthorized access by [email]',
    category: 'Authentication',
    severity: 'WARNING',
    typical_outcome: 'FAILURE',
  },

  // Fetch Reports Status Events
  PENDING_REPORT_STATUS_REQUESTED: {
    event_name: 'Pending Report Status Requested',
    action_value: 'PENDING_REPORT_STATUS_REQUESTED',
    description_template: 'Pending report status requested for job id [job_id]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  // Fetch Reports Status Events
  PENDING_REPORT_DOWNLOAD_REQUESTED: {
    event_name: 'Pending Report Download Requested',
    action_value: 'PENDING_REPORT_DOWNLOAD_REQUESTED',
    description_template: 'Pending report download requested for job id [job_id] by [email]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  INVALID_PARAMETERS_REPORT_STATUS_DOWNLOAD: {
    event_name: 'Invalid Parameters',
    action_value: 'INVALID_PARAMETERS',
    description_template: 'Invalid job id or malformed request',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  PENDING_REPORT_REQUESTED: {
    event_name: 'Pending Report Requested',
    action_value: 'PENDING_REPORT_REQUESTED',
    description_template:
      'Pending report requested from [Start Date] to [End Date] for [Email/All]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  // Report Execution Events
  REPORT_REQUEST_INITIATED: {
    event_name: 'Report request initiated',
    action_value: 'REPORT_REQUEST_INITIATED',
    description_template:
      'Report [ReportId] request initiated by [Email] with filter options as [Filters] with job id [JobId]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  FAST_PATH_JOB_COMPLETED: {
    event_name: 'Report generated using fast path',
    action_value: 'FAST_PATH_JOB_COMPLETED',
    description_template: 'Report [ReportId] executed via fast path for user [Email]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  CACHE_PATH_JOB_COMPLETED: {
    event_name: 'Report generated using cache path',
    action_value: 'CACHE_PATH_JOB_COMPLETED',
    description_template: 'Report [ReportId] executed via cache path for user [Email]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SLOW_PATH_SELECTED: {
    event_name: 'Slow path selected',
    action_value: 'SLOW_PATH_SELECTED',
    description_template: 'Slow path execution selected for report [ReportId]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SLOW_PATH_JOB_COMPLETED: {
    event_name: 'Report job completed for slow path',
    action_value: 'SLOW_PATH_JOB_COMPLETED',
    description_template: 'Report [ReportId] completed for user [Email] via slow path',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  REPORT_JOB_FAILED: {
    event_name: 'Report job failed',
    action_value: 'REPORT_JOB_FAILED',
    description_template: 'Report [ReportId] failed for job [JobId]',
    category: 'Execution',
    severity: 'ERROR',
    typical_outcome: 'FAILURE',
  },

  UNAUTHORIZED_ACCESS_REPORT: {
    event_name: 'Unauthorized access',
    action_value: 'UNAUTHORIZED_ACCESS',
    description_template: 'User [Email] is not authorized to access report [ReportId]',
    category: 'Authorization',
    severity: 'ERROR',
    typical_outcome: 'FAILURE',
  },

  EMAIL_HEADER_MISSING: {
    event_name: 'Missing email header',
    action_value: 'EMAIL_HEADER_MISSING',
    description_template: 'Email header missing in API request',
    category: 'Validation',
    severity: 'ERROR',
    typical_outcome: 'FAILURE',
  },

  INVALID_EMAIL_FORMAT: {
    event_name: 'Invalid email format',
    action_value: 'INVALID_EMAIL_FORMAT',
    description_template: 'Invalid email format received: [Email]',
    category: 'Validation',
    severity: 'WARNING',
    typical_outcome: 'FAILURE',
  },

  INTERNAL_ERROR: {
    event_name: 'Internal system error',
    action_value: 'INTERNAL_ERROR',
    description_template: 'System error occurred while processing request',
    category: 'System',
    severity: 'CRITICAL',
    typical_outcome: 'FAILURE',
  },

  REPORT_STATUS_UPDATED: {
    event_name: 'Report status updated',
    action_value: 'REPORT_STATUS_UPDATED',
    description_template:
      'Report job [JobId] status changed from [OLD_STATUS] to [NEW_STATUS] for report [ReportId]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  EXPORT_JOB_CREATED: {
    event_name: 'Export job created',
    action_value: 'EXPORT_JOB_CREATED',
    description_template: 'Export job [JobId] created for report [ReportId] by user [Email]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  CACHE_EXPORT_JOB_CREATED: {
    event_name: 'Cache export job created',
    action_value: 'CACHE_EXPORT_JOB_CREATED',
    description_template: 'Cache export job [JobId] created for report [ReportId] by user [Email]',
    category: 'Execution',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  // Materialized view refresh cron events
  MV_REFRESH_CRON_STARTED: {
    event_name: 'Materialized view refresh cron job started',
    action_value: 'MV_REFRESH_CRON_STARTED',
    description_template: 'Materialized view refresh cron job [JobName] started',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  MV_REFRESH_CRON_COMPLETED: {
    event_name: 'Materialized view refresh cron job completed',
    action_value: 'MV_REFRESH_CRON_COMPLETED',
    description_template: 'Materialized view refresh cron job [JobName] completed. [Details]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  MV_REFRESH_CRON_FAILED: {
    event_name: 'Materialized view refresh cron job failed',
    action_value: 'MV_REFRESH_CRON_FAILED',
    description_template: 'Materialized view refresh cron job [JobName] failed. Error: [Error]',
    category: 'Data Access',
    severity: 'ERROR',
    typical_outcome: 'FAILURE',
  },

  MV_REFRESH_CRON_SKIPPED: {
    event_name: 'Materialized view refresh cron job skipped',
    action_value: 'MV_REFRESH_CRON_SKIPPED',
    description_template: 'Materialized view refresh cron job [JobName] skipped. [Reason]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  // Filter options API events
  FILTER_OPTIONS_REQUESTED: {
    event_name: 'Filter options requested',
    action_value: 'FILTER_OPTIONS_REQUESTED',
    description_template:
      'Filter options requested for field_name [field_name] with search_value [search_value] by [email]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  FILTER_VALIDATION_FAILED: {
    event_name: 'Filter validation failed',
    action_value: 'FILTER_VALIDATION_FAILED',
    description_template: 'Filter validation failed: [reason] by [email]',
    category: 'Validation',
    severity: 'WARNING',
    typical_outcome: 'FAILURE',
  },

  // Report Schedule Events
  SCHEDULE_CREATED: {
    event_name: 'Report schedule created',
    action_value: 'SCHEDULE_CREATED',
    description_template: 'Schedule created for report [report_type] by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SCHEDULE_UPDATED: {
    event_name: 'Report schedule updated',
    action_value: 'SCHEDULE_UPDATED',
    description_template: 'Schedule [id] updated for [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SCHEDULE_FETCHED: {
    event_name: 'Report schedules fetched',
    action_value: 'SCHEDULE_FETCHED',
    description_template: 'Schedules fetched for [email]',
    category: 'Data Access',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SCHEDULE_DISABLED: {
    event_name: 'Report schedule disabled/enabled',
    action_value: 'SCHEDULE_DISABLED',
    description_template: 'Schedule [id] set is_active=[is_active] by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SCHEDULE_DELETED: {
    event_name: 'Report schedule deleted',
    action_value: 'SCHEDULE_DELETED',
    description_template: 'Schedule [id] deleted by [email]',
    category: 'Configuration',
    severity: 'INFO',
    typical_outcome: 'SUCCESS',
  },

  SCHEDULE_VALIDATION_FAILED: {
    event_name: 'Schedule validation failed',
    action_value: 'SCHEDULE_VALIDATION_FAILED',
    description_template: 'Schedule validation failed: [reason] for [email]',
    category: 'Validation',
    severity: 'WARNING',
    typical_outcome: 'FAILURE',
  },
};

/**
 * Get audit event configuration by action value
 * @param {string} actionValue - Action value (e.g., 'INITIATE_BOT')
 * @returns {Object|null} Event configuration or null if not found
 */
export const getAuditEvent = (actionValue) => {
  return Object.values(AUDIT_EVENTS).find((event) => event.action_value === actionValue) || null;
};

/**
 * Get all audit events
 * @returns {Object} All audit events
 */
export const getAllAuditEvents = () => {
  return AUDIT_EVENTS;
};
