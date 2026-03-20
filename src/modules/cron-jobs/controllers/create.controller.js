/**
 * Generic Report Archive Controller
 * Handles API requests for archiving any report type
 */
import { successResponse, errorResponse } from '../../../utils/response.js';
import logger from '../../../utils/logger.js';
import { getSupportedReportTypes, isReportTypeSupported } from '../helper/cron-job.helper.js';
import { archiveReportMonthEnd } from '../services/cron-job.service.js';

/**
 * Trigger report archive (manual API trigger).
 * Works with any supported report type.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const runReportArchiveNow = async (req, res) => {
  try {
    // Get reportType from header (preferred) or fallback to params for backward compatibility
    const reportType = req.headers['reportid'];
    console.log('reportType', req.headers);

    if (!reportType) {
      return errorResponse(
        res,
        'reportId header is required. Supported values: astra-report, sample-and-promo-report, daily-call-detail, call-and-rcpa-status-report',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    if (!isReportTypeSupported(reportType)) {
      const supportedTypes = getSupportedReportTypes().join(', ');
      return errorResponse(
        res,
        `Unsupported report type: ${reportType}. Supported types: ${supportedTypes}`,
        400,
        'INVALID_REPORT_TYPE',
        req.requestId,
        req
      );
    }

    logger.info('[ReportArchiveAPI] Manual trigger received', {
      reportType,
      requestId: req.requestId,
      route: '/cron/reports/archive',
      source: req.headers['report-type'] ? 'header' : 'params',
    });

    const result = await archiveReportMonthEnd({
      reportType,
      trigger: 'api',
      requestId: req.requestId,
    });

    return successResponse(res, result, 200, req.requestId, req);
  } catch (error) {
    const reportType =
      req.headers['report-type'] || req.headers['reportType'] || req.params?.reportType;

    logger.error('[ReportArchiveAPI] Manual trigger failed', {
      reportType,
      requestId: req.requestId,
      error: error.message,
      stack: error.stack,
    });

    return errorResponse(
      res,
      `Failed to archive ${reportType || 'report'} to history`,
      500,
      'ARCHIVE_ERROR',
      req.requestId,
      req
    );
  }
};

/**
 * Get list of supported report types for archiving
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getSupportedReportTypesList = async (req, res) => {
  try {
    const supportedTypes = getSupportedReportTypes();

    return successResponse(
      res,
      {
        supportedReportTypes: supportedTypes,
        count: supportedTypes.length,
      },
      200,
      req.requestId,
      req
    );
  } catch (error) {
    logger.error('[ReportArchiveAPI] Failed to get supported report types', {
      requestId: req.requestId,
      error: error.message,
      stack: error.stack,
    });

    return errorResponse(
      res,
      'Failed to get supported report types',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
