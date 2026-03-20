/**
 * Schedule Create Controller
 * POST /schedules - Create a new report schedule
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as scheduleService from '../services/schedule.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Create schedule
 * @param {Object} req - Express request (req.body validated by Joi)
 * @param {Object} res - Express response
 * @param {Function} next - Express next (passes errors to error handler)
 */
export const createSchedule = async (req, res, next) => {
  const startTime = Date.now();
  const userEmail = req.headers.user_email;
  const body = { ...(req.body || {}), userEmail };

  try {
    const schedule = await scheduleService.createSchedule(body);

    await auditService.log(
      'SCHEDULE_CREATED',
      `Schedule created for report ${schedule.reportType} by ${schedule.userEmail}`
    );

    logger.info('Schedule created', {
      id: schedule.id,
      userEmail: schedule.userEmail,
      reportType: schedule.reportType,
      requestId: req.requestId,
      durationMs: Date.now() - startTime,
    });

    return successResponse(res, schedule, 201, req.requestId, req, 'Schedule created successfully');
  } catch (err) {
    logger.warn('Schedule create failed', {
      userEmail,
      error: err.message,
      requestId: req.requestId,
    });

    await auditService
      .log(
        'SCHEDULE_VALIDATION_FAILED',
        `Schedule validation failed: ${err.message} for ${userEmail || 'unknown'}`
      )
      .catch(() => {});

    next(err);
  }
};
