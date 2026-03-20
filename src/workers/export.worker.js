/**
 * Export Worker Thread
 *
 * Generic worker that handles export jobs for all report types.
 * Uses the report registry to dynamically load report handlers.
 *
 * This worker performs:
 * - Role/hierarchy resolution (if not provided)
 * - Database queries for report data (via registered handlers)
 * - Excel file generation (via registered handlers)
 * - SharePoint upload (for v4 route)
 *
 * Communication with main thread via parentPort.postMessage()
 */

import { parentPort, workerData } from 'worker_threads';
import { unlink } from 'fs/promises';
import * as astraReportService from '../modules/reports/services/astra-report.service.js';
import { convertFileToBytesStream } from '../utils/fileToBytes.util.js';
import { uploadFileToSharePointV2 } from '../utils/sharepoint.util.js';
import { getReportHandler } from '../modules/reports/core/report-registry.js';

// Import handlers registration to ensure they're registered
import '../modules/reports/core/report-handlers.js';

const {
  jobId,
  email,
  routeVersion = 'v3',
  isReportSchedule = false,
  role,
  hierarchy,
  reportKey = 'astra_report',
  filters = {},
} = workerData;

// Scheduled jobs always use v4 so they upload to SharePoint and main thread can store sharepoint_url
const effectiveRouteVersion = isReportSchedule ? 'v4' : (routeVersion || 'v3');

if (!jobId || !email) {
  parentPort.postMessage({
    jobId,
    status: 'failed',
    error: 'Missing required jobId or email in workerData',
  });
  process.exit(1);
}

/**
 * Execute export job in worker thread
 */
(async () => {
  const startTime = Date.now();

  try {
    const COLOR_YELLOW = '\x1b[33m';
    const COLOR_GREEN = '\x1b[32m';
    const COLOR_MAGENTA = '\x1b[35m';
    const RESET = '\x1b[0m';

    // Send status update
    parentPort.postMessage({
      jobId,
      status: 'processing',
      message: `${COLOR_MAGENTA}[EXPORT_TIMING][WORKER] Worker started processing${RESET}`,
    });

    /* -------------------------------------------------
       1️⃣ Use role & hierarchy passed from controller
       (No need to fetch again - already determined in controller)
    ------------------------------------------------- */

    // Role and hierarchy are passed from controller to avoid duplicate DB queries
    // If not provided (e.g., from old jobs), fetch them as fallback
    let resolvedRole = role;
    let resolvedHierarchy = hierarchy;

    if (!resolvedRole || !resolvedHierarchy) {
      // Fallback: fetch role/hierarchy if not provided (for backward compatibility)
      const roleStart = Date.now();
      // Check if user is admin (returns null if not admin, does not throw)
      const adminResult = await astraReportService.getAdminPositionFromEmail(email);

      if (adminResult) {
        // User is admin
        resolvedRole = adminResult.role;
        resolvedHierarchy = { ...adminResult };
        delete resolvedHierarchy.role;
      } else {
        // User is not admin, fetch normal user role/hierarchy
        const userResult = await astraReportService.getPositionFromEmail(email);
        resolvedRole = userResult.role;
        resolvedHierarchy = { ...userResult };
        delete resolvedHierarchy.role;
      }
      const roleDurationMs = Date.now() - roleStart;
      parentPort.postMessage({
        jobId,
        status: 'processing',
        message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER] Role resolved (fallback) in ${roleDurationMs} ms${RESET}`,
        role: resolvedRole,
      });
    } else {
      parentPort.postMessage({
        jobId,
        status: 'processing',
        message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER] Using role/hierarchy from controller${RESET}`,
        role: resolvedRole,
      });
    }

    /* -------------------------------------------------
       2️⃣ Get report handler from registry
    ------------------------------------------------- */

    const handler = getReportHandler(reportKey);

    if (!handler) {
      parentPort.postMessage({
        jobId,
        status: 'failed',
        error: `No handler registered for report key: ${reportKey}`,
      });
      return;
    }

    /* -------------------------------------------------
       3️⃣ Fetch report data using registered handler
    ------------------------------------------------- */

    const dataStart = Date.now();

    let reportData;
    let additionalData = null; // For reports that need extra data (e.g., Astra SFE keys)

    try {
      reportData = await handler.fetchData(email, filters, resolvedRole, resolvedHierarchy);

      // Special handling for Astra report - fetch SFE keys (filtered by time_key and division; division from filters or from PC_HIERARCHY by email/role)
      if (reportKey === 'astra_report') {
        const kpiStart = Date.now();
        const { data: astraSfeKeys } = await astraReportService.getAstraSfeKeys({
          ...filters,
          email,
          role: resolvedRole,
        });
        additionalData = astraSfeKeys;
        parentPort.postMessage({
          jobId,
          status: 'processing',
          message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] KPI keys fetched in ${
            Date.now() - kpiStart
          } ms${RESET}`,
        });
      }
    } catch (error) {
      parentPort.postMessage({
        jobId,
        status: 'failed',
        error: `Failed to fetch report data: ${error.message}`,
        stack: error.stack,
      });
      return;
    }

    // Log memory usage after data fetch
    const memUsage = process.memoryUsage();
    parentPort.postMessage({
      jobId,
      status: 'processing',
      message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] Data fetched in ${
        Date.now() - dataStart
      } ms${RESET}`,
      memoryMB: {
        heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
        heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2),
        rss: (memUsage.rss / 1024 / 1024).toFixed(2),
      },
    });

    // Force GC hint after loading large dataset
    if (global.gc) {
      await new Promise((resolve) => setImmediate(resolve));
      global.gc();
    }

    /* -------------------------------------------------
       4️⃣ Check if data is empty
    ------------------------------------------------- */

    const isEmpty = handler.isEmptyCheck
      ? handler.isEmptyCheck(reportData)
      : !reportData || (Array.isArray(reportData) && reportData.length === 0);

    if (isEmpty) {
      parentPort.postMessage({
        jobId,
        status: 'completed',
        jobStatus: 'completed',
        filePath: null,
        fileName: null,
        is_data_available: false,
        message: `${COLOR_GREEN}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] No data to export, completed in ${(
          (Date.now() - startTime) /
          1000
        ).toFixed(2)} s${RESET}`,
        duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
      });
      return;
    }

    /* -------------------------------------------------
       5️⃣ Generate Excel file using registered handler
    ------------------------------------------------- */

    const excelStart = Date.now();
    parentPort.postMessage({
      jobId,
      status: 'processing',
      jobStatus: 'generating_file',
      message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] Starting Excel generation${RESET}`,
    });

    let filePath, fileName;
    try {
      // Pass additional data if available (e.g., Astra SFE keys); filters for astra_report key fetch when keys not provided
      const context = { role: resolvedRole };
      const exportResult = await handler.exportToExcel(
        reportData,
        additionalData,
        filters,
        context
      );
      filePath = exportResult?.filePath;
      fileName = exportResult?.fileName;

      if (filePath == null || fileName == null) {
        throw new Error(
          `Report handler "${reportKey}" did not return filePath and fileName. ` +
            'exportToExcel must return { filePath: string, fileName: string }.'
        );
      }
    } catch (error) {
      parentPort.postMessage({
        jobId,
        status: 'failed',
        error: `Failed to generate Excel file: ${error.message}`,
        stack: error.stack,
      });
      return;
    }

    const excelDurationMs = Date.now() - excelStart;

    // Clear large data references to help GC
    reportData = null;
    additionalData = null;

    // Force garbage collection hint if available
    if (global.gc) {
      await new Promise((resolve) => setImmediate(resolve));
      global.gc();
    }

    /* -------------------------------------------------
       6️⃣ Upload to SharePoint (for v4 route)
    ------------------------------------------------- */

    let sharepointUrl = null;
    let finalFilePath = filePath;

    if (effectiveRouteVersion === 'v4') {
      const sharepointStart = Date.now();
      parentPort.postMessage({
        jobId,
        status: 'processing',
        message: `${COLOR_YELLOW}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] Uploading to SharePoint...${RESET}`,
      });

      try {
        const excelBytes = await convertFileToBytesStream(filePath);
        sharepointUrl = await uploadFileToSharePointV2(excelBytes, fileName);

        const sharepointDurationMs = Date.now() - sharepointStart;
        parentPort.postMessage({
          jobId,
          status: 'processing',
          message: `${COLOR_GREEN}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] Uploaded to SharePoint in ${sharepointDurationMs} ms${RESET}`,
        });

        // Delete local file after successful SharePoint upload
        // try {
        //   await unlink(filePath);
        // } catch (unlinkErr) {
        //   parentPort.postMessage({
        //     jobId,
        //     status: 'processing',
        //     message: `[EXPORT_WARNING] Failed to delete local file after SharePoint upload: ${unlinkErr.message}`,
        //   });
        // }

        // For v4, we don't need to keep the local file
        finalFilePath = null;
      } catch (sharepointError) {
        parentPort.postMessage({
          jobId,
          status: 'failed',
          error: `SharePoint upload failed: ${sharepointError.message}`,
          stack: sharepointError.stack,
        });
        return;
      }
    }

    /* -------------------------------------------------
       7️⃣ Send completion message
    ------------------------------------------------- */

    const duration = Date.now() - startTime;

    parentPort.postMessage({
      jobId,
      status: 'completed',
      jobStatus: 'completed',
      filePath: finalFilePath, // null for v4, filePath for v3
      fileName,
      sharepointUrl, // null for v3, shareable URL for v4
      is_data_available: true, // Data exists since we generated the file
      duration: `${(duration / 1000).toFixed(2)}s`,
      message: `${COLOR_GREEN}[EXPORT_TIMING][WORKER][${reportKey.toUpperCase()}] Excel generated in ${excelDurationMs} ms, total ${(
        duration / 1000
      ).toFixed(2)} s${RESET}`,
    });
  } catch (error) {
    const errorMessage = error.message || String(error);
    const duration = Date.now() - startTime;

    // Send error message
    parentPort.postMessage({
      jobId,
      status: 'failed',
      error: errorMessage,
      stack: error.stack,
      duration: `${(duration / 1000).toFixed(2)}s`,
    });
  }
})();
