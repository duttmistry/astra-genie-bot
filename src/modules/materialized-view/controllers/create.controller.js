import { ASTRA_REPORT_ROLES } from '../../../utils/astra-report.util.js';
import { errorResponse, successResponse } from '../../../utils/response.js';
import {
  getAstraReportDataRoleWise,
  refreshMaterializedViewsService,
} from '../services/mv-astra-report.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import {
  getOrCreateJob,
  tryAcquireRun,
  setCompleted,
  setFailed,
} from '../services/mv-jobs-control.service.js';

//#region [Materialized View Creation]
export const createMaterializedView = async (req, res) => {
  const reportKey = 'astra_report';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-astra-report-mv',
    scheduleExpression: process.env.ASTRA_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'CONFLICT',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const roles = ASTRA_REPORT_ROLES;
    const results = {};

    for (const role of roles) {
      const result = await getAstraReportDataRoleWise(role);

      if (!result.success) {
        await setFailed({
          reportKey,
          errorMessage: result.message,
          executionDurationMs: Date.now() - startMs,
        });
        return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
      }

      results[role] = {
        message: result?.message,
        recordCount: result?.recordCount || 0,
      };
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    return successResponse(
      res,
      {
        message: 'All materialized views created successfully',
        roles: results,
      },
      200,
      req.requestId
    );
  } catch (error) {
    console.error('❌ Unexpected error creating materialized views:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating materialized views',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Materialized View Creation]

//#region [Materialized View Refresh]
export const refreshMaterializedView = async (req, res) => {
  const reportKey = 'astra_report';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-astra-report-mv',
    scheduleExpression: process.env.ASTRA_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'CONFLICT',
      req?.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const data = await refreshMaterializedViewsService({ calledFromCron: false });

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(res, data, 200, req?.requestId);

    // After sending HTTP response, trigger admin cache seed in background (non-blocking)
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports())
      .catch((seedError) => {
        console.error('❌ Error seeding admin request cache after MV refresh:', seedError);
      });

    return httpResponse;
  } catch (error) {
    console.error('❌ Error refreshing materialized views:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      error.message || 'Unexpected error',
      500,
      'INTERNAL_ERROR',
      req?.requestId,
      req
    );
  }
};

//#endregion [Materialized View Refresh]
