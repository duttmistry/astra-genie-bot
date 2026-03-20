/**
 * Schedule Delete Controller
 * DELETE /schedules - Delete a report schedule (schedule_id in header)
 */
import { successResponse } from '../../../utils/response.js';
import * as scheduleService from '../services/schedule.service.js';
import logger from '../../../utils/logger.js';
import auditService from '../../../utils/audit.service.js';

/**
 * Delete schedule by id (id from schedule_id header; user_email header required)
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next (passes errors to error handler)
 */
export const deleteSchedule = async (req, res, next) => {
  const startTime = Date.now();
  const id = req.headers.schedule_id;
  const userEmail = req.headers.user_email;

  try {
    const deleted = await scheduleService.deleteSchedule(id, userEmail);

    await auditService.log(
      'SCHEDULE_DELETED',
      `Schedule ${deleted.id} deleted by ${deleted.userEmail}`
    );

    logger.info('Schedule deleted', {
      id: deleted.id,
      userEmail: deleted.userEmail,
      requestId: req.requestId,
      durationMs: Date.now() - startTime,
    });

    return successResponse(
      res,
      { id: deleted.id, reportType: deleted.reportType },
      200,
      req.requestId,
      req,
      'Schedule deleted successfully'
    );
  } catch (err) {
    logger.warn('Schedule delete failed', {
      id,
      userEmail: req.headers?.user_email,
      error: err.message,
      requestId: req.requestId,
    });
    await auditService
      .log(
        'SCHEDULE_VALIDATION_FAILED',
        `Schedule delete failed: ${err.message} for ${userEmail || 'unknown'}`
      )
      .catch(() => {});
    next(err);
  }
};
