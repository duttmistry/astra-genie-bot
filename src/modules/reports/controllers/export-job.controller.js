/**
 * Export Job Controller
 * Handles export job status queries and file downloads
 */

import { errorResponse, successResponse } from '../../../utils/response.js';
import { getJobStatus, getQueueStats } from '../../../services/export-queue.service.js';
import logger from '../../../utils/logger.js';
import { convertFileToBytesStream } from '../../../utils/fileToBytes.util.js';
import fs from 'fs';
import path from 'path';

/**
 * Get export job status by job_id
 */
export const getExportJobStatus = async (req, res) => {
  try {
    const { jobId } = req.params;

    if (!jobId) {
      return errorResponse(res, 'Job ID is required', 400, req.requestId, req);
    }

    const job = await getJobStatus(jobId);

    if (!job) {
      return errorResponse(res, 'Job not found', 404, 'JOB_NOT_FOUND', req.requestId, req);
    }

    logger.info('Export job status retrieved', {
      requestId: req.requestId,
      jobId,
      status: job.status,
    });

    return successResponse(
      res,
      {
        job_id: job.job_id,
        status: job.status,
        file_name: job.file_name,
        error_message: job.error_message,
        created_at: job.created_at,
        updated_at: job.updated_at,
        // Only include file_path if status is completed (for security)
        ...(job.status === 'completed' && job.file_path
          ? { file_path: job.file_path, download_url: `/api/export-jobs/${jobId}/download` }
          : {}),
      },
      200,
      req.requestId
    );
  } catch (error) {
    logger.error('Get export job status error', {
      requestId: req.requestId,
      error: error.message,
      stack: error.stack,
    });

    return errorResponse(res, error.message, 500, 'GET_JOB_STATUS_ERROR', req.requestId, req);
  }
};

/**
 * Download export file by job_id
 */
export const downloadExportFile = async (req, res) => {
  try {
    const { jobId } = req.params;

    if (!jobId) {
      return errorResponse(res, 'Job ID is required', 400, req.requestId, req);
    }

    const job = await getJobStatus(jobId);

    if (!job) {
      return errorResponse(res, 'Job not found', 404, 'JOB_NOT_FOUND', req.requestId, req);
    }

    if (job.status !== 'completed') {
      return errorResponse(
        res,
        `Job is not completed. Current status: ${job.status}`,
        400,
        'JOB_NOT_COMPLETED',
        req.requestId
      );
    }

    if (!job.file_path || !job.file_name) {
      return errorResponse(
        res,
        'File path or file name not found for completed job',
        500,
        'FILE_NOT_FOUND',
        req.requestId
      );
    }

    // Check if file exists
    const filePath = path.isAbsolute(job.file_path)
      ? job.file_path
      : path.join(process.cwd(), job.file_path);

    if (!fs.existsSync(filePath)) {
      logger.error('Export file not found on disk', {
        requestId: req.requestId,
        jobId,
        filePath,
      });

      return errorResponse(res, 'Export file not found', 404, 'FILE_NOT_FOUND', req.requestId, req);
    }

    // Convert file to bytes and send
    const excelBytes = await convertFileToBytesStream(filePath);

    logger.info('Export file downloaded', {
      requestId: req.requestId,
      jobId,
      fileName: job.file_name,
      sizeInBytes: excelBytes.length,
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${job.file_name}"`);
    // excelBytes is already a Buffer from convertFileToBytesStream
    // Don't call Buffer.from() again as it can cause offset errors with large files
    res.send(excelBytes);

    // Cleanup: Delete file after sending (async)
    fs.unlink(filePath, (err) => {
      if (err) {
        logger.warn('Failed to delete export file after download', {
          requestId: req.requestId,
          jobId,
          filePath,
          error: err.message,
        });
      } else {
        logger.info('Export file deleted after download', {
          requestId: req.requestId,
          jobId,
          filePath,
        });
      }
    });
  } catch (error) {
    logger.error('Download export file error', {
      requestId: req.requestId,
      error: error.message,
      stack: error.stack,
    });

    return errorResponse(res, error.message, 500, 'DOWNLOAD_EXPORT_FILE_ERROR', req.requestId, req);
  }
};

/**
 * Get queue statistics
 * This endpoint is completely non-blocking - just reads from memory
 */
export const getQueueStatsController = async (req, res) => {
  try {
    // Synchronous, non-blocking operations only
    const stats = getQueueStats();
    const memUsage = process.memoryUsage();

    // Return immediately - no async operations that could block
    return successResponse(
      res,
      {
        queue: stats,
        memory: {
          heapUsedMB: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
          heapTotalMB: (memUsage.heapTotal / 1024 / 1024).toFixed(2),
          rssMB: (memUsage.rss / 1024 / 1024).toFixed(2),
        },
        timestamp: new Date().toISOString(),
      },
      200,
      req.requestId
    );
  } catch (error) {
    logger.error('Get queue stats error', {
      requestId: req.requestId,
      error: error.message,
      stack: error.stack,
    });

    return errorResponse(res, error.message, 500, 'GET_QUEUE_STATS_ERROR', req.requestId, req);
  }
};
