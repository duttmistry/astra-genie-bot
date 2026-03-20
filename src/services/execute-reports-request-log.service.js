import db from '../models/index.js';
import logger from '../utils/logger.js';

const { ExecuteReportsRequestLog } = db;

/**
 * Create a request log entry for /reports/execute.
 * Stores full request payload + headers and request timestamp.
 *
 * @param {Object} params
 * @param {Object} params.req - Express request object
 * @returns {Promise<string|null>} log id
 */
export const createExecuteReportRequestLog = async ({ req }) => {
  try {
    const log = await ExecuteReportsRequestLog.create({
      request_payload: req.body || {},
      request_headers: req.headers || {},
      request_datetime: new Date(),
    });

    return log.id;
  } catch (error) {
    logger.error('Failed to create execute report request log', {
      error: error.message,
      stack: error.stack,
    });
    return null;
  }
};

/**
 * Update an existing request log with response + export_job_id.
 *
 * @param {Object} params
 * @param {string} params.logId
 * @param {Object} params.responseBody
 * @param {string|null} params.exportJobId
 * @returns {Promise<void>}
 */
export const updateExecuteReportRequestLog = async ({
  logId,
  responseBody,
  exportJobId = null,
}) => {
  if (!logId) return;

  try {
    await ExecuteReportsRequestLog.update(
      {
        response_body: responseBody,
        response_datetime: new Date(),
        export_job_id: exportJobId,
      },
      {
        where: { id: logId },
      }
    );
  } catch (error) {
    logger.error('Failed to update execute report request log', {
      logId,
      error: error.message,
      stack: error.stack,
    });
  }
};


