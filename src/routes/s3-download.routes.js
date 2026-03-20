/**
 * S3 download routes
 * Download files from S3 by object key
 */
import express from 'express';
import {
  downloadFile,
  listKeys,
  importDailyCallDetail,
  getImportJobLogs,
} from '../modules/s3-download/controllers/download.controller.js';
import { importDailyCallDetailFromS3 } from '../modules/s3-download/controllers/s3-import.controller.js';

const router = express.Router();

// List keys in bucket (must be before :key route): GET /s3-download/list?prefix=...&maxKeys=100
router.get('/list', listKeys);

// Import CSVs from S3 into gbq_daily_call_detail_report and daily_call_report_gbq_sync (streaming, parallel).
// POST /s3-download/import-daily-call-detail?truncate=true&batchSize=2000&syncToDailyCallReportGbqSync=true
//   &useWorkerPool=true&maxConcurrency=8&useAdminWorkers=true
router.post('/import-daily-call-detail', importDailyCallDetailFromS3);
// Get import job logs (progress, status): GET /s3-download/import-daily-call-detail/logs or /logs/:id
router.get('/import-daily-call-detail/logs', getImportJobLogs);
router.get('/import-daily-call-detail/logs/:id', getImportJobLogs);

// Download by key: GET /s3-download?key=path/to/file or GET /s3-download/path/to/file
router.get('/', downloadFile);
router.get('/:key(.*)', downloadFile);

export default router;
