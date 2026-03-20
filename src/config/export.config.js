/**
 * Export Configuration
 *
 * Global configuration constants for export job processing.
 * These values are used across all report types for consistency.
 */

/**
 * Maximum time (in milliseconds) to wait for a job to complete before returning SLOW path
 * Default: 20 seconds
 */
export const EXPORT_JOB_TIMEOUT_MS = 90000;

/**
 * Polling interval (in milliseconds) for checking job status
 * Default: 500ms (checks every half second)
 */
export const EXPORT_JOB_POLL_INTERVAL_MS = 500;

/**
 * Default route version for exports
 * - 'v3': Returns file path (legacy)
 * - 'v4': Returns SharePoint URL (current)
 */
export const DEFAULT_ROUTE_VERSION = 'v4';

/**
 * Job type constants
 */
export const JOB_TYPES = {
  FAST: 'FAST', // Job completed within timeout
  SLOW: 'SLOW', // Job took longer than timeout
};

/**
 * Job status constants
 */
export const JOB_STATUS = {
  QUEUED: 'queued',
  PROCESSING: 'processing',
  GENERATING_FILE: 'generating_file',
  COMPLETED: 'completed',
  FAILED: 'failed',
};
