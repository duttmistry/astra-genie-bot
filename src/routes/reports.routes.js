/**
 * Reports routes
 * Handles report execution endpoints
 */
import express from 'express';
import * as reportsController from '../modules/reports/controllers/index.js';
import {
  validateHeaders,
  reportsHeaderSchema,
  validateExecuteReportHeaders,
  executeReportHeaderSchema,
  validateExecuteReportBody,
} from '../validators/reports.validator.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Reports
 *   description: Report execution APIs for generating various types of reports
 */

/**
 * @swagger
 * /api/{api_version}/reports/execute:
 *   post:
 *     summary: Execute dynamic report based on report_id and filters
 *     tags: [Reports]
 *     description: |
 *       Executes a single report based on the provided report_id and filters.
 *       Supported report types:
 *       - `astra-report` - Uses MvTmAstraReport, MvAsmAstraReport, MvRsmAstraReport models
 *       - `sample-and-promo-report` - Uses GgiVwSampleAndPromo model
 *       - `daily-call-detail` - Uses GgiVwDailyCallDetail model
 *       - `call-and-rcpa-status-report` - Uses GgiVwCallAndRcpaStatus model
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *           default: v1
 *         description: API version
 *         example: v1
 *       - in: header
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User email address (required for authentication and report generation)
 *         example: user@example.com
 *       - in: header
 *         name: request-time
 *         required: false
 *         schema:
 *           type: string
 *           pattern: '^\d{4}/\d{2}/\d{2} \d{2}:\d{2}$'
 *         description: Request timestamp in format yyyy/mm/dd HH:mm (e.g., 2024/01/15 14:30). If not provided, current time will be used.
 *         example: "2024/01/15 14:30"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - report_id
 *             properties:
 *               report_id:
 *                 type: string
 *                 enum: [astra-report, sample-and-promo-report, daily-call-detail, call-and-rcpa-status-report]
 *                 description: Type of report to execute
 *                 example: astra-report
 *               filters:
 *                 type: object
 *                 description: Query filters to apply for this report
 *                 additionalProperties: true
 *                 properties:
 *                   month:
 *                     type: string
 *                     enum: [Current_Month, Last_Month, 2_months_ago, 6_months_ago, Current_Quarter, Last_Quarter, All]
 *                     description: Month filter for astra-report
 *                     example: All
 *                   TIME_KEY:
 *                     type: object
 *                     description: Time range filter
 *                     properties:
 *                       gte:
 *                         type: string
 *                         format: date
 *                         example: "2024-01-01"
 *                       lte:
 *                         type: string
 *                         format: date
 *                         example: "2024-12-31"
 *                   EMPLOYEE_CD:
 *                     type: integer
 *                     description: Employee code filter
 *                     example: 12345
 *           examples:
 *             astraReport:
 *               summary: Astra Report with month filter
 *               value:
 *                 report_id: astra-report
 *                 filters:
 *                   month: All
 *             dailyCallDetail:
 *               summary: Daily Call Detail Report with time range
 *               value:
 *                 report_id: daily-call-detail
 *                 filters:
 *                   TIME_KEY:
 *                     gte: "2024-01-01"
 *                     lte: "2024-12-31"
 *             sampleAndPromo:
 *               summary: Sample and Promo Report with filters
 *               value:
 *                 report_id: sample-and-promo-report
 *                 filters:
 *                   TIME_KEY:
 *                     gte: "2024-01-01"
 *                     lte: "2024-12-31"
 *                   EMPLOYEE_CD: 12345
 *     responses:
 *       200:
 *         description: Report executed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   oneOf:
 *                     - type: object
 *                       description: Astra report data structure
 *                       properties:
 *                         tm:
 *                           type: array
 *                           items:
 *                             type: object
 *                         asm:
 *                           type: array
 *                           items:
 *                             type: object
 *                         rsm:
 *                           type: array
 *                           items:
 *                             type: object
 *                     - type: object
 *                       description: Other report data structure
 *                       properties:
 *                         data:
 *                           type: array
 *                           items:
 *                             type: object
 *                         count:
 *                           type: integer
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *                   example: "550e8400-e29b-41d4-a716-446655440000"
 *             examples:
 *               astraReport:
 *                 summary: Astra Report response
 *                 value:
 *                   success: true
 *                   data:
 *                     tm: []
 *                     asm: []
 *                     rsm: []
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *               sampleAndPromoReport:
 *                 summary: Sample and Promo Report response
 *                 value:
 *                   success: true
 *                   data:
 *                     data: []
 *                     count: 0
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *       400:
 *         description: Validation error or invalid request
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "Request body must be an array of report objects"
 *                     code:
 *                       type: string
 *                       example: "VALIDATION_ERROR"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *             examples:
 *               missingEmail:
 *                 summary: Missing email header
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "Email header is required"
 *                     code: "VALIDATION_ERROR"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *               invalidBody:
 *                 summary: Invalid request body
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "Request body must be an array of report objects"
 *                     code: "VALIDATION_ERROR"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *               missingReportId:
 *                 summary: Missing report_id
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "report_id is required in request body"
 *                     code: "VALIDATION_ERROR"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *               unsupportedReportId:
 *                 summary: Unsupported report_id
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "Unsupported report_id: invalid-type. Supported values: astra-report, sample-and-promo-report, daily-call-detail, call-and-rcpa-status-report"
 *                     code: "INVALID_REPORT_TYPE"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "Error executing report"
 *                     code:
 *                       type: string
 *                       example: "INTERNAL_ERROR"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       503:
 *         description: Database connection error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "Database connection error"
 *                     code:
 *                       type: string
 *                       example: "DATABASE_ERROR"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 */

/**
 * @swagger
 * /api/{api_version}/reports:
 *   get:
 *     summary: Get available reports for the authenticated user
 *     tags: [Reports]
 *     description: |
 *       Returns a list of reports available to the user based on their role.
 *       The response includes report metadata including report name, ID, and available filters.
 *       Reports are filtered based on the user's role (ADMIN, TM, ASM, RSM, etc.)
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *           default: v1
 *         description: API version
 *         example: v1
 *       - in: header
 *         name: user_email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User email address (required for authentication and role-based report filtering)
 *         example: user@example.com
 *     responses:
 *       200:
 *         description: Reports retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     categories:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           category_key:
 *                             type: string
 *                             description: Unique identifier for the category
 *                             example: "vision_report"
 *                           category_title:
 *                             type: string
 *                             description: Display name of the category
 *                             example: "Vision Report"
 *                           reports:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 report_name:
 *                                   type: string
 *                                   description: Display name of the report
 *                                   example: "Astra Report"
 *                                 report_key:
 *                                   type: string
 *                                   description: Unique identifier for the report
 *                                   example: "astra_report"
 *                                 available_filters:
 *                                   type: object
 *                                   description: Available filter options for this report
 *                                   properties:
 *                                     month:
 *                                       type: array
 *                                       items:
 *                                         type: string
 *                                       description: Available month filter options
 *                                       example: ["all", "last_month", "current_month", "2_months_ago", "6_months_ago", "current_quarter", "last_quarter"]
 *                                 defaultFilters:
 *                                   type: object
 *                                   description: User's default filter preferences for this report
 *                                   example: {}
 *                                 last_gbq_data_sync_date:
 *                                   type: string
 *                                   format: date-time
 *                                   nullable: true
 *                                   description: Last date when data was synced from Google BigQuery
 *                                   example: "2024-01-15T10:30:00.000Z"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *                   example: "550e8400-e29b-41d4-a716-446655440000"
 *             examples:
 *               success:
 *                 summary: Successful response
 *                 value:
 *                   success: true
 *                   data:
 *                     categories:
 *                       - category_key: "vision_report"
 *                         category_title: "Vision Report"
 *                         reports:
 *                           - report_name: "Astra Report"
 *                             report_key: "astra_report"
 *                             available_filters:
 *                               month:
 *                                 - "all"
 *                                 - "last_month"
 *                                 - "current_month"
 *                                 - "2_months_ago"
 *                                 - "6_months_ago"
 *                                 - "current_quarter"
 *                                 - "last_quarter"
 *                             defaultFilters: {}
 *                             last_gbq_data_sync_date: "2024-01-15T10:30:00.000Z"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *       400:
 *         description: Validation error - missing or invalid user_email header
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "user_email header must be a valid email address"
 *                     code:
 *                       type: string
 *                       example: "VALIDATION_ERROR"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *             examples:
 *               missingEmail:
 *                 summary: Missing email header
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "user_email header is required"
 *                     code: "VALIDATION_ERROR"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *               invalidEmail:
 *                 summary: Invalid email format
 *                 value:
 *                   success: false
 *                   error:
 *                     message: "user_email header must be a valid email address"
 *                     code: "VALIDATION_ERROR"
 *                   requestId: "550e8400-e29b-41d4-a716-446655440000"
 *       401:
 *         description: Unauthorized - user not found in hierarchy or not authorized
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "[user@example.com] is not authorized to access any reports"
 *                     code:
 *                       type: string
 *                       example: "UNAUTHORIZED"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: "Error getting reports"
 *                     code:
 *                       type: string
 *                       example: "INTERNAL_SERVER_ERROR"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 */
router.get('/', validateHeaders(reportsHeaderSchema), reportsController.getReports);
router.post('/execute', reportsController.executeReport);
router.post('/fetch', reportsController.fetchReports);
router.get('/:jobId/status', reportsController.getReportStatus);
router.get('/:jobId/download', reportsController.downloadReportFromJobID);
router.get('/pending', reportsController.getPendingReports);

export default router;
