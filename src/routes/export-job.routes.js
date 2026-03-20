/**
 * Export Job routes
 * Handles export job status and download endpoints
 */
import express from 'express';
import * as exportJobController from '../modules/reports/controllers/export-job.controller.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Export Jobs
 *   description: Export Job APIs for checking status and downloading files
 */

/**
 * @swagger
 * /api/v1/export-jobs/{jobId}:
 *   get:
 *     summary: Get export job status by job_id
 *     tags: [Export Jobs]
 *     description: |
 *       Retrieves the status of an export job by its job_id.
 *       Returns status (queued, running, completed, failed) and file information if completed.
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The job ID returned when enqueuing the export
 *     responses:
 *       200:
 *         description: Job status retrieved successfully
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
 *                     job_id:
 *                       type: string
 *                       format: uuid
 *                       example: "550e8400-e29b-41d4-a716-446655440000"
 *                     status:
 *                       type: string
 *                       enum: [queued, running, completed, failed]
 *                       example: "completed"
 *                     file_name:
 *                       type: string
 *                       nullable: true
 *                       example: "astra_report_1234567890.xlsx"
 *                     file_path:
 *                       type: string
 *                       nullable: true
 *                       description: Only present if status is completed
 *                       example: "/path/to/file.xlsx"
 *                     download_url:
 *                       type: string
 *                       nullable: true
 *                       description: Only present if status is completed
 *                       example: "/api/v1/export-jobs/550e8400-e29b-41d4-a716-446655440000/download"
 *                     error_message:
 *                       type: string
 *                       nullable: true
 *                       description: Only present if status is failed
 *                       example: "Error message here"
 *                     created_at:
 *                       type: string
 *                       format: date-time
 *                     updated_at:
 *                       type: string
 *                       format: date-time
 *       404:
 *         description: Job not found
 *       500:
 *         description: Failed to retrieve job status
 */

/**
 * @swagger
 * /api/v1/export-jobs/stats:
 *   get:
 *     summary: Get export queue statistics
 *     tags: [Export Jobs]
 *     description: Returns current queue status including active jobs, pending jobs, and concurrency settings
 *     responses:
 *       200:
 *         description: Queue statistics retrieved successfully
 */
// IMPORTANT: Define /stats BEFORE /:jobId to avoid route conflicts
router.get('/stats', exportJobController.getQueueStatsController);

router.get('/:jobId', exportJobController.getExportJobStatus);

/**
 * @swagger
 * /api/v1/export-jobs/{jobId}/download:
 *   get:
 *     summary: Download export file by job_id
 *     tags: [Export Jobs]
 *     description: |
 *       Downloads the completed export file by job_id.
 *       Only works for jobs with status "completed".
 *       The file will be deleted after download.
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The job ID returned when enqueuing the export
 *     responses:
 *       200:
 *         description: File downloaded successfully
 *         headers:
 *           Content-Disposition:
 *             schema:
 *               type: string
 *               example: attachment; filename="astra_report_1234567890.xlsx"
 *           Content-Type:
 *             schema:
 *               type: string
 *               example: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Bad request (job not completed or invalid job ID)
 *       404:
 *         description: Job or file not found
 *       500:
 *         description: Failed to download file
 */
router.get('/:jobId/download', exportJobController.downloadExportFile);

export default router;
