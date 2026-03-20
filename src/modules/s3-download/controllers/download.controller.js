/**
 * S3 download controller
 * Streams file from S3 to response
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import { getObject, isS3Configured, listObjectKeys } from '../services/s3.service.js';
import { importDailyCallDetailFromS3 } from '../services/s3-daily-call-import.service.js';
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import { processDueSchedules } from '../../schedule/services/schedule.service.js';

/**
 * List S3 object keys (find keys in your bucket)
 * GET /s3-download/list?prefix=reports/2024&maxKeys=100
 * Use the returned keys with the download endpoint.
 */
export const listKeys = async (req, res) => {
  try {
    if (!isS3Configured()) {
      return errorResponse(
        res,
        'S3 storage is not configured',
        503,
        'S3_NOT_CONFIGURED',
        req.requestId,
        req
      );
    }
    const prefix = req.query.prefix || '';
    const maxKeys = Math.min(parseInt(req.query.maxKeys, 10) || 100, 1000);
    const result = await listObjectKeys({ prefix, maxKeys });
    return successResponse(
      res,
      { keys: result.keys, truncated: result.truncated },
      200,
      req.requestId,
      req
    );
  } catch (error) {
    if (error.code === 'S3_NOT_CONFIGURED') {
      return errorResponse(res, error.message, 503, 'S3_NOT_CONFIGURED', req.requestId, req);
    }
    logger.error('S3 list keys error:', error);
    return errorResponse(
      res,
      error.message || 'Failed to list S3 keys',
      500,
      'S3_LIST_ERROR',
      req.requestId,
      req
    );
  }
};

/**
 * Import daily call detail CSVs from S3 (prefix ASTRA_GENIE_CALL_DETAIL) into gbq_daily_call_detail_report.
 * POST /s3-download/import-daily-call-detail?truncate=true
 * Responds immediately with "proceeding with the data"; import runs in background. Progress and completion are logged.
 */
export const importDailyCallDetail = async (req, res) => {
  try {
    if (!isS3Configured()) {
      return errorResponse(
        res,
        'S3 storage is not configured',
        503,
        'S3_NOT_CONFIGURED',
        req.requestId,
        req
      );
    }

    const truncateBeforeLoad = req.query.truncate === 'true' || req.query.truncate === '1';
    const batchSize = Math.min(Math.max(1, parseInt(req.query.batchSize, 10) || 1000), 5000);
    const syncToDailyCallReportGbqSync = req.query.syncToDailyCallReportGbqSync !== 'false';
    const useWorkerPool = req.query.useWorkerPool !== 'false';
    const maxConcurrency = Math.min(Math.max(1, parseInt(req.query.maxConcurrency, 10) || 8), 12);
    const useAdminWorkers =
      req.query.useAdminWorkers === 'true' || req.query.useAdminWorkers === '1';

    const requestId = req.requestId || null;
    logger.info('[S3 Import] Import requested, starting in background', {
      requestId,
      truncateBeforeLoad,
      batchSize,
      syncToDailyCallReportGbqSync,
      useWorkerPool,
      maxConcurrency,
      useAdminWorkers,
    });

    importDailyCallDetailFromS3({
      truncateBeforeLoad,
      batchSize,
      requestId,
      syncToDailyCallReportGbqSync,
      useWorkerPool,
      maxConcurrency,
      useAdminWorkers,
    })
      .then((result) => {
        if (result.success) {
          logger.info('[S3 Import] Background import completed successfully', {
            requestId,
            filesProcessed: result.filesProcessed,
            totalRowsInserted: result.totalRowsInserted,
          });

          // Optional: trigger scheduled report processing immediately after a successful import.
          // This does not replace the cron; it just reduces latency.
          if (process.env.TRIGGER_REPORT_SCHEDULES_AFTER_IMPORT === '1') {
            processDueSchedules()
              .then((scheduleResult) => {
                logger.info('[S3 Import] Triggered report schedule processing after import', {
                  requestId,
                  processed: scheduleResult?.processed ?? 0,
                });
              })
              .catch((err) => {
                logger.error('[S3 Import] Failed to process report schedules after import', {
                  requestId,
                  error: err.message,
                });
              });
          }
        } else {
          logger.error('[S3 Import] Background import failed', {
            requestId,
            error: result.error,
          });
        }
      })
      .catch((err) => {
        logger.error('[S3 Import] Background import error', {
          requestId,
          error: err.message,
          stack: err.stack,
        });
      });

    return successResponse(
      res,
      {
        message:
          'Import started. We are proceeding with the data in the background. Poll GET /s3-download/import-daily-call-detail/logs for progress.',
        status: 'processing',
      },
      202,
      req.requestId,
      req
    );
  } catch (error) {
    logger.error('S3 import daily call detail error:', error);
    return errorResponse(
      res,
      error.message || 'Failed to start import',
      500,
      'S3_IMPORT_ERROR',
      req.requestId,
      req
    );
  }
};

/**
 * Get import job logs (list or by id).
 * GET /s3-download/import-daily-call-detail/logs - list recent logs (default limit 20)
 * GET /s3-download/import-daily-call-detail/logs?limit=50
 * GET /s3-download/import-daily-call-detail/logs/:id - get specific log by id
 */
export const getImportJobLogs = async (req, res) => {
  try {
    const { id } = req.params;
    if (id) {
      const log = await db.ImportDailyCallDetailJobLogsUsingWorker.findByPk(id);
      if (!log) {
        return errorResponse(res, 'Import job log not found', 404, 'NOT_FOUND', req.requestId, req);
      }
      return successResponse(res, log.toJSON(), 200, req.requestId, req);
    }
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 20), 100);
    const logs = await db.ImportDailyCallDetailJobLogsUsingWorker.findAll({
      order: [['job_started_at', 'DESC']],
      limit,
    });
    return successResponse(res, { logs: logs.map((l) => l.toJSON()) }, 200, req.requestId, req);
  } catch (error) {
    logger.error('Get import job logs error:', error);
    return errorResponse(
      res,
      error.message || 'Failed to get import job logs',
      500,
      'LOGS_ERROR',
      req.requestId,
      req
    );
  }
};

/**
 * Download file from S3 by key
 * GET /:key or query ?key=...
 * Streams the file to the response with appropriate headers
 */
export const downloadFile = async (req, res) => {
  try {
    if (!isS3Configured()) {
      return errorResponse(
        res,
        'S3 storage is not configured',
        503,
        'S3_NOT_CONFIGURED',
        req.requestId,
        req
      );
    }

    const key = req.params.key || req.query.key;
    if (!key) {
      return errorResponse(
        res,
        'Missing required parameter: key (S3 object key)',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    const result = await getObject(key);
    const { Body, ContentType, ContentLength, ContentDisposition } = result;

    if (ContentType) {
      res.setHeader('Content-Type', ContentType);
    }
    if (ContentLength) {
      res.setHeader('Content-Length', ContentLength);
    }
    // Suggest filename for download (decode key for safe filename)
    const filename = key.split('/').pop() || 'download';
    const disposition =
      ContentDisposition || `attachment; filename="${encodeURIComponent(filename)}"`;
    res.setHeader('Content-Disposition', disposition);

    Body.pipe(res);
  } catch (error) {
    if (error.name === 'NoSuchKey') {
      return errorResponse(res, 'File not found', 404, 'NOT_FOUND', req.requestId, req);
    }
    if (error.code === 'S3_NOT_CONFIGURED') {
      return errorResponse(res, error.message, 503, 'S3_NOT_CONFIGURED', req.requestId, req);
    }
    logger.error('S3 download error:', error);
    return errorResponse(
      res,
      error.message || 'Failed to download file from S3',
      500,
      'S3_DOWNLOAD_ERROR',
      req.requestId,
      req
    );
  }
};
