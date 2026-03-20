/**
 * Report Schedule routes
 * Create, update, fetch, disable, delete schedules.
 * All endpoints require user_email header.
 *
 * FILTERS OBJECT (Required for POST, Optional for PUT):
 * {
 *   "month": "current_month" (required - one of: all, current_month, last_month, 2_months_ago, last_2_month, last_3_month, 6_months_ago, rolling_quarter, current_quarter, last_quarter),
 *   "sm": [] (optional - Sales Manager IDs),
 *   "rsm": [] (optional - Regional Sales Manager IDs),
 *   "asm": [] (optional - Area Sales Manager IDs),
 *   "tm": [] (optional - Territory Manager IDs),
 *   "cluster": [] (optional - Cluster codes),
 *   "division": [] (optional - Division codes),
 *   "vh": [] (optional - Vertical Hierarchy values),
 *   "dh": [] (optional - Distribution Hierarchy values),
 *   "nsm": [] (optional - Non-Sales Manager values)
 * }
 *
 * CURL examples (base URL: http://localhost:3000/api/v1/schedules):
 *
 * 1) GET - Fetch user schedules (headers: user_email required; optional is_active)
 *    curl -X GET "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com"
 *    curl -X GET "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "is_active: true"
 *
 * 2) POST - Create schedule (header: user_email; body: reportType, frequency, scheduleTime, deliveryType[], filters, etc.)
 *    deliveryType: array of "entire_excel_report" | "summary" (stored in DB as comma-separated).
 *    Daily with filters:
 *    curl -X POST "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "Content-Type: application/json" -d "{\"reportType\":\"SALES_SUMMARY\",\"frequency\":\"DAILY\",\"scheduleTime\":\"09:30\",\"deliveryType\":[\"entire_excel_report\",\"summary\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"current_month\",\"sm\":[],\"rsm\":[],\"asm\":[],\"tm\":[\"50174824\"],\"cluster\":[],\"division\":[],\"vh\":[],\"dh\":[],\"nsm\":[]}}"
 *
 *    Weekly with dayOfWeek and filters:
 *    curl -X POST "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "Content-Type: application/json" -d "{\"reportType\":\"SALES_SUMMARY\",\"frequency\":\"WEEKLY\",\"scheduleTime\":\"09:30\",\"dayOfWeek\":\"MONDAY\",\"deliveryType\":[\"entire_excel_report\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"last_month\",\"sm\":[],\"rsm\":[],\"asm\":[],\"tm\":[],\"cluster\":[],\"division\":[],\"vh\":[],\"dh\":[],\"nsm\":[]}}"
 *    curl -X POST "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "Content-Type: application/json" -d "{\"reportType\":\"SALES_SUMMARY\",\"frequency\":\"WEEKLY\",\"scheduleTime\":\"09:30\",\"dayOfWeek\":[\"monday\",\"wednesday\"],\"deliveryType\":[\"entire_excel_report\",\"summary\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"current_quarter\",\"tm\":[\"50174824\",\"50174825\"],\"sm\":[],\"rsm\":[],\"asm\":[],\"cluster\":[],\"division\":[],\"vh\":[],\"dh\":[],\"nsm\":[]}}"
 *
 *    Monthly with dayOfMonth and filters:
 *    curl -X POST "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "Content-Type: application/json" -d "{\"reportType\":\"SALES_SUMMARY\",\"frequency\":\"MONTHLY\",\"scheduleTime\":\"09:30\",\"dayOfMonth\":\"first_working_day\",\"deliveryType\":[\"summary\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"all\",\"sm\":[],\"rsm\":[],\"asm\":[],\"tm\":[],\"cluster\":[],\"division\":[],\"vh\":[],\"dh\":[],\"nsm\":[]}}"
 *    curl -X POST "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "Content-Type: application/json" -d "{\"reportType\":\"SALES_SUMMARY\",\"frequency\":\"MONTHLY\",\"scheduleTime\":\"09:30\",\"dayOfMonth\":[\"first_working_day\",\"early_bird\"],\"deliveryType\":[\"entire_excel_report\",\"summary\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"current_month\",\"sm\":[],\"rsm\":[],\"asm\":[],\"tm\":[],\"cluster\":[],\"division\":[],\"vh\":[],\"dh\":[],\"nsm\":[]}}"
 *
 * 3) PATCH - Disable/Enable schedule (headers: user_email, schedule_id; body: is_active)
 *    curl -X PATCH "http://localhost:3000/api/v1/schedules/active" -H "user_email: user@example.com" -H "schedule_id: 1" -H "Content-Type: application/json" -d "{\"is_active\":false}"
 *
 * 4) PUT - Update schedule (headers: user_email, schedule_id; body: fields to update including optional filters; timezone optional; dayOfWeek/dayOfMonth support multi-select as in POST)
 *    curl -X PUT "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "schedule_id: 1" -H "Content-Type: application/json" -d "{\"scheduleTime\":\"10:00\",\"frequency\":\"WEEKLY\",\"dayOfWeek\":[\"tuesday\",\"thursday\"],\"timezone\":\"Asia/Kolkata\",\"filters\":{\"month\":\"last_month\",\"tm\":[\"50174824\"]}}"
 *
 * 5) DELETE - Delete schedule (headers: user_email, schedule_id)
 *    curl -X DELETE "http://localhost:3000/api/v1/schedules" -H "user_email: user@example.com" -H "schedule_id: 1"
 */
import express from 'express';
import * as scheduleController from '../modules/schedule/controllers/index.js';
import { validate } from '../middleware/validator.js';
import {
  createScheduleSchema,
  updateScheduleSchema,
  disableScheduleSchema,
  scheduleHeaderSchema,
  scheduleHeaderWithIdSchema,
  getSchedulesHeaderSchema,
  validateScheduleHeaders,
} from '../validators/schedule.validator.js';
import {
  validateUser,
  checkUserReportAccess,
} from '../modules/default-filters/services/default-filters.service.js';
import { errorResponse } from '../utils/response.js';
import logger from '../utils/logger.js';
import auditService from '../utils/audit.service.js';

const router = express.Router();

/**
 * Common middleware to ensure the user is allowed to schedule the requested reportType.
 * 1) User must exist in admin table or PC hierarchy.
 * 2) User's role must have permission for the report (UserGroupReportMapping).
 * Returns distinct error messages for: user not in system vs report permission not assigned.
 */
const ensureScheduleReportAccess = async (req, res, next) => {
  const userEmail = req.headers.user_email;
  const reportType = req.body?.reportType;

  if (!reportType) {
    return next();
  }

  try {
    const userInfo = await validateUser(userEmail);
    if (!userInfo) {
      logger.warn('Schedule access denied: user not in admin or PC hierarchy', {
        userEmail,
        reportType,
        requestId: req.requestId,
      });
      await auditService
        .log(
          'UNAUTHORIZED_ACCESS',
          `User ${userEmail || 'unknown'} not found in admin or PC hierarchy for schedule ${reportType}`
        )
        .catch(() => {});

      return errorResponse(
        res,
        'User not found in admin table or PC hierarchy. Please contact your administrator.',
        403,
        'FORBIDDEN',
        req.requestId,
        req
      );
    }

    const hasAccess = await checkUserReportAccess(userEmail, reportType);
    if (!hasAccess) {
      logger.warn('Schedule access denied: no report permission', {
        userEmail,
        reportType,
        requestId: req.requestId,
      });
      await auditService
        .log(
          'UNAUTHORIZED_ACCESS',
          `User ${userEmail || 'unknown'} does not have permission to schedule report ${reportType}`
        )
        .catch(() => {});

      return errorResponse(
        res,
        'You do not have permission to schedule this report. Please contact your administrator.',
        403,
        'FORBIDDEN',
        req.requestId,
        req
      );
    }

    return next();
  } catch (err) {
    const message = err?.message || '';

    if (
      message.includes('not found in the system hierarchy') ||
      message.includes('User not found in hierarchy') ||
      message.includes('Unable to identify the role') ||
      message.includes('contact your administrator')
    ) {
      logger.warn('User validation error while validating schedule report access', {
        userEmail,
        reportType,
        error: message,
        requestId: req.requestId,
      });
      await auditService
        .log('UNAUTHORIZED_ACCESS', `Unauthorized access by ${userEmail || 'unknown'}`)
        .catch(() => {});

      return errorResponse(
        res,
        message || 'User not found in admin table or PC hierarchy. Please contact your administrator.',
        400,
        'BAD_REQUEST',
        req.requestId,
        req
      );
    }

    logger.error('Error while validating schedule report access', {
      userEmail,
      reportType,
      error: message,
      requestId: req.requestId,
    });
    await auditService
      .log(
        'API_FAILURE',
        `API Error: ${message || 'An error occurred while validating schedule report access'}`
      )
      .catch(() => {});

    return errorResponse(
      res,
      'Failed to validate report access. Please try again or contact your administrator.',
      500,
      'INTERNAL_SERVER_ERROR',
      req.requestId,
      req
    );
  }
};

// One schedule entry per user + report_type; delivery_type on that row is comma-separated (e.g. entire_excel_report,summary).
// GET /schedules - fetch user schedules (header: user_email required; optional is_active)
router.get('/', validateScheduleHeaders(getSchedulesHeaderSchema), scheduleController.getSchedules);

// POST /schedules - create schedule (header: user_email; body validated)
router.post(
  '/',
  validateScheduleHeaders(scheduleHeaderSchema),
  validate(createScheduleSchema, 'body'),
  ensureScheduleReportAccess,
  scheduleController.createSchedule
);

// PATCH /active - disable/enable schedule (headers: user_email, schedule_id; body: is_active)
router.patch(
  '/active',
  validateScheduleHeaders(scheduleHeaderWithIdSchema),
  validate(disableScheduleSchema, 'body'),
  scheduleController.setScheduleActive
);

// PUT / - update schedule (headers: user_email, schedule_id; body: fields to update)
router.put(
  '/',
  validateScheduleHeaders(scheduleHeaderWithIdSchema),
  validate(updateScheduleSchema, 'body'),
  ensureScheduleReportAccess,
  scheduleController.updateSchedule
);

// DELETE / - delete schedule (headers: user_email, schedule_id)
router.delete(
  '/',
  validateScheduleHeaders(scheduleHeaderWithIdSchema),
  scheduleController.deleteSchedule
);

export default router;
