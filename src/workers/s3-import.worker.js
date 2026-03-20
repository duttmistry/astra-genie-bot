/**
 * S3 Import Worker Thread
 *
 * Processes a single S3 file: streams from S3 → PostgreSQL COPY (pg-copy-streams).
 * Used for parallel import of daily call detail CSVs to achieve high throughput
 * (target: 1M records in ~10 minutes).
 *
 * workerData: { fileKey, schema, table, requestId }
 * postMessage: { success, rowsImported?, error? }
 */
import { parentPort, workerData } from 'worker_threads';
import { runSingleFileCopyImport } from '../modules/s3-download/services/s3-daily-call-import.service.js';

const { fileKey, schema, table, requestId } = workerData;

if (!fileKey || !schema || !table) {
  parentPort.postMessage({
    success: false,
    error: 'Missing required workerData: fileKey, schema, table',
  });
  process.exit(1);
}

(async () => {
  try {
    const rowsImported = await runSingleFileCopyImport({
      schema,
      table,
      key: fileKey,
      requestId: requestId || null,
    });
    parentPort.postMessage({
      success: true,
      rowsImported,
      fileKey,
    });
  } catch (error) {
    parentPort.postMessage({
      success: false,
      error: error?.message || String(error),
      fileKey,
    });
  }
})();
