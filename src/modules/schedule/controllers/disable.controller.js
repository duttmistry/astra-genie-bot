/**
 * Schedule Disable/Enable Controller
 * PATCH /schedules/active - Set is_active (schedule_id in header)
 */
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as scheduleService from '../services/schedule.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Set schedule active/inactive (headers: user_email, schedule_id; body: is_active)
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next (passes errors to error handler)
 */
export const setScheduleActive = async (req, res, next) => {
  const startTime = Date.now();
  const id = req.headers.schedule_id;
  const body = req.body || {};
  const userEmail = req.headers.user_email;
  const isActive = body.is_active;

  try {
    if (typeof isActive !== 'boolean') {
      await auditService.log(
        'SCHEDULE_VALIDATION_FAILED',
        `Schedule active update failed: is_active must be boolean for ${userEmail}`
      );
      return errorResponse(
        res,
        'is_active is required and must be a boolean',
        400,
        'VALIDATION_ERROR',
        req.requestId,
        req
      );
    }

    const schedule = await scheduleService.setScheduleActive(id, isActive, userEmail);

    await auditService.log(
      'SCHEDULE_DISABLED',
      `Schedule ${schedule.id} set is_active=${schedule.isActive} by ${schedule.userEmail}`
    );

    logger.info('Schedule active updated', {
      id: schedule.id,
      isActive: schedule.isActive,
      userEmail: schedule.userEmail,
      requestId: req.requestId,
      durationMs: Date.now() - startTime,
    });

    return successResponse(
      res,
      schedule,
      200,
      req.requestId,
      req,
      `Schedule ${schedule.isActive ? 'enabled' : 'disabled'} successfully`
    );
  } catch (err) {
    logger.warn('Schedule active update failed', {
      id,
      userEmail: req.headers?.user_email,
      error: err.message,
      requestId: req.requestId,
    });
    await auditService
      .log(
        'SCHEDULE_VALIDATION_FAILED',
        `Schedule active update failed: ${err.message} for ${userEmail || 'unknown'}`
      )
      .catch(() => {});
    next(err);
  }
};
