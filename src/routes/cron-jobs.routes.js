import express from 'express';
// Keep backward compatibility with old route
import {
  runReportArchiveNow,
} from '../modules/cron-jobs/controllers/create.controller.js';

const router = express.Router();

/**
 * @swagger
 * /api/{api_version}/cron/reports/archive:
 *   post:
 *     summary: Trigger report archive manually via API
 *     tags: [Cron Jobs]
 *     description: |
 *       Triggers the month-end archive process for a specific report type.
 *       Supported report types: astra-report, sample-and-promo-report, daily-call-detail, call-and-rcpa-status-report
 *       The report type must be provided in the 'report-type' header.
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *         description: API version
 *       - in: header
 *         name: report-type
 *         required: true
 *         schema:
 *           type: string
 *           enum: [astra-report, sample-and-promo-report, daily-call-detail, call-and-rcpa-status-report]
 *         description: Report type to archive (must be provided in header)
 *         example: astra-report
 *     responses:
 *       200:
 *         description: Archive process started successfully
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
 *                     reportType:
 *                       type: string
 *                       example: astra-report
 *                     totalArchived:
 *                       type: integer
 *                     currentMonth:
 *                       type: string
 *       400:
 *         description: Invalid or missing report type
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
 *                       example: "report-type header is required"
 *       500:
 *         description: Archive process failed
 */
router.post('/reports/archive', runReportArchiveNow);

export default router;
