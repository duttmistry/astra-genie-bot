/**
 * Schedule Read Controller
 * GET /schedules - Fetch user schedules (email-wise)
 */
import { successResponse } from '../../../utils/response.js';
import * as scheduleService from '../services/schedule.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Get schedules for the user (user_email header required; optional is_active header to filter)
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next (passes errors to error handler)
 */
export const getSchedules = async (req, res, next) => {
  const startTime = Date.now();
  const userEmail = req.headers.user_email ?? req.get('user-email');
  const isActiveHeader = req.headers.is_active ?? req.get('is-active');
  const isActive =
    isActiveHeader !== undefined && isActiveHeader !== '' ? isActiveHeader === 'true' : undefined;

  try {
    const schedules = await scheduleService.getSchedulesByUser(userEmail, {
      is_active: isActive,
    });

    await auditService.log('SCHEDULE_FETCHED', `Schedules fetched for ${userEmail}`);

    logger.info('Schedules fetched', {
      userEmail,
      count: schedules.length,
      requestId: req.requestId,
      durationMs: Date.now() - startTime,
    });

    return successResponse(res, { schedules }, 200, req.requestId, req, "Schedules fetched successfully");
  } catch (err) {
    logger.warn('Schedules fetch failed', {
      userEmail: req.headers?.user_email,
      error: err.message,
      requestId: req.requestId,
    });
    next(err);
  }
};
