/**
 * Schedule Update Controller
 * PUT /schedules - Update a report schedule (schedule_id in header)
 */
import { successResponse } from '../../../utils/response.js';
import * as scheduleService from '../services/schedule.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Update schedule by id (id from schedule_id header)
 * @param {Object} req - Express request (req.headers.schedule_id, req.body)
 * @param {Object} res - Express response
 * @param {Function} next - Express next (passes errors to error handler)
 */
export const updateSchedule = async (req, res, next) => {
  const startTime = Date.now();
  const id = req.headers.schedule_id;
  const body = req.body || {};
  const userEmail = req.headers.user_email;

  try {
    const schedule = await scheduleService.updateSchedule(id, body, userEmail);

    await auditService.log(
      'SCHEDULE_UPDATED',
      `Schedule ${schedule.id} updated for ${schedule.userEmail}`
    );

    logger.info('Schedule updated', {
      id: schedule.id,
      userEmail: schedule.userEmail,
      requestId: req.requestId,
      durationMs: Date.now() - startTime,
    });

    return successResponse(res, schedule, 200, req.requestId, req, 'Schedule updated successfully');
  } catch (err) {
    logger.warn('Schedule update failed', {
      id,
      userEmail: req.headers?.user_email,
      error: err.message,
      requestId: req.requestId,
    });

    await auditService
      .log(
        'SCHEDULE_VALIDATION_FAILED',
        `Schedule update failed: ${err.message} for ${userEmail || 'unknown'}`
      )
      .catch(() => {});

    next(err);
  }
};
