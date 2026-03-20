/**
 * Materialized View Controllers for Other Reports
 * Handles creation of materialized views for individual report tables
 */

import { errorResponse, successResponse } from '../../../utils/response.js';
import { createSampleAndPromoReportS3MV } from '../services/mv-sample-and-promo-report-s3.service.js';
import { createCampaignReportS3MV } from '../services/mv-campaign-report-s3.service.js';
import { createDailyCallDetailReportS3MV } from '../services/mv-daily-call-detail-report-s3.service.js';
import { createCallAndRcpaStatusReportS3MV } from '../services/mv-call-and-rcpa-status-report-s3.service.js';
import { createHcpMastersS3MV } from '../services/mv-hcp-masters-s3.service.js';
import { createRcpaReportS3MV } from '../services/mv-rcpa-report-s3.service.js';
import { ASTRA_REPORT_ROLES } from '../../../utils/astra-report.util.js';
import { getAstraReportS3DataRoleWise, createKpiColumnsMaterializedViewFromS3 } from '../services/mv-astra-report-s3.service.js';
import { seedAdminRequestCacheForReports } from '../../../services/admin-cache-seed.service.js';
import { createChemistMastersMV } from '../services/mv-chemist-masters.service.js';
import {
  getOrCreateJob,
  tryAcquireRun,
  setCompleted,
  setFailed,
} from '../services/mv-jobs-control.service.js';

//#region [Create Astra Report Materialized View]

/**
 * Create materialized view for astra_report table (simple version, not role-wise)
 * This creates a single materialized view from astra_report table
 */
export const createAstraReportMaterializedView = async (req, res) => {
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
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const roles = ASTRA_REPORT_ROLES;
    const results = {};

    await createKpiColumnsMaterializedViewFromS3();

    for (const role of roles) {
      const result = await getAstraReportS3DataRoleWise(role);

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

    await setCompleted({ reportKey, executionDurationMs: Date.now() - startMs });

    const httpResponse = successResponse(
      res,
      {
        message: 'All materialized views created successfully',
        roles: results,
      },
      200,
      req.requestId
    );

    // After sending HTTP response, trigger admin cache seed for astra_report in background
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['astra_report']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after Astra report MV creation:',
          seedError
        );
      });

    return httpResponse;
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

//#endregion [Create Astra Report Materialized View]

//#region [Create Sample and Promo Report Materialized View]
export const createSampleAndPromoReportMaterializedView = async (req, res) => {
  const reportKey = 'sample_and_promo';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-sample-and-promo-report-mv',
    scheduleExpression: process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createSampleAndPromoReportS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    // After sending HTTP response, trigger admin cache seed for sample-and-promo-report in background
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['sample_and_promo']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after Sample and Promo MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error('❌ Unexpected error creating Sample and Promo Report materialized view:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating Sample and Promo Report materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create Sample and Promo Report Materialized View]

//#region [Create Daily Call Detail Report Materialized View]
export const createDailyCallDetailReportMaterializedView = async (req, res) => {
  const reportKey = 'daily_call_report';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-daily-call-detail-report-mv',
    scheduleExpression: process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createDailyCallDetailReportS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    // After sending HTTP response, trigger admin cache seed for daily-call-detail-report in background
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['daily_call_report']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after Daily Call Detail MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error(
      '❌ Unexpected error creating Daily Call Detail Report materialized view:',
      error
    );
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating Daily Call Detail Report materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create Daily Call Detail Report Materialized View]

//#region [Create HCP Masters Materialized View]
export const createHcpMastersMaterializedView = async (req, res) => {
  const reportKey = 'hcp_masters';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-hcp-masters-mv',
    scheduleExpression: process.env.HCP_MASTERS_MV_CRON_TIME || '0 0 * * *',
  });
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createHcpMastersS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['hcp_masters']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after HCP Masters MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error('❌ Unexpected error creating HCP Masters materialized view:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating HCP Masters materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create HCP Masters Materialized View]

//#region [Create Call and RCPA Status Report Materialized View]
export const createCallAndRcpaStatusReportMaterializedView = async (req, res) => {
  const reportKey = 'call_and_rcpa_report';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-call-and-rcpa-status-report-mv',
    scheduleExpression: process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createCallAndRcpaStatusReportS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    // After sending HTTP response, trigger admin cache seed for call-and-rcpa-status-report in background
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['call_and_rcpa_report']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after Call and RCPA Status MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error(
      '❌ Unexpected error creating Call and RCPA Status Report materialized view:',
      error
    );
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating Call and RCPA Status Report materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};

export const createRcpaReportMaterializedView = async (req, res) => {
  const reportKey = 'rcpa';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-rcpa-report-mv',
    scheduleExpression: process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createRcpaReportS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['rcpa']))
      .catch((seedError) => {
        console.error('âŒ Error seeding admin request cache after RCPA MV creation:', seedError);
      });

    return httpResponse;
  } catch (error) {
    console.error('âŒ Unexpected error creating RCPA Report materialized view:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating RCPA Report materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create Call and RCPA Status Report Materialized View]

//#region [Create Campaign Report Materialized View]
export const createCampaignReportMaterializedView = async (req, res) => {
  const reportKey = 'campaign_detail';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-campaign-report-mv',
    scheduleExpression: process.env.CAMPAIGN_REPORT_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createCampaignReportS3MV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    // After sending HTTP response, trigger admin cache seed for campaign-detail in background
    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['campaign_detail']))
      .catch((seedError) => {
        console.error(
          '❌ Error seeding admin request cache after Campaign Detail MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error('❌ Unexpected error creating Campaign Detail materialized view:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating Campaign Detail materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create Campaign Report Materialized View]

//#region [Create Chemist Masters Materialized View]
export const createChemistMastersMaterializedView = async (req, res) => {
  const reportKey = 'chemist_masters';
  await getOrCreateJob({
    reportKey,
    cronName: 'refresh-chemist-masters-mv',
    scheduleExpression: process.env.CHEMIST_MASTERS_MV_CRON_TIME || '0 0 * * *',
  });
  // Only run when status is not RUNNING (SCHEDULED, COMPLETED, FAILED can acquire)
  const acquired = await tryAcquireRun({ reportKey, triggerType: 'api' });
  if (!acquired) {
    return errorResponse(
      res,
      'MV refresh already running for this report. Please try again later.',
      409,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }

  const startMs = Date.now();
  try {
    const result = await createChemistMastersMV();

    if (!result.success) {
      await setFailed({
        reportKey,
        errorMessage: result.message,
        executionDurationMs: Date.now() - startMs,
      });
      return errorResponse(res, result.message, 500, 'INTERNAL_ERROR', req.requestId, req);
    }

    await setCompleted({
      reportKey,
      executionDurationMs: Date.now() - startMs,
    });

    const httpResponse = successResponse(
      res,
      {
        message: result.message,
        recordCount: result.recordCount || 0,
      },
      200,
      req.requestId,
      req
    );

    Promise.resolve()
      .then(() => seedAdminRequestCacheForReports(['chemist_masters']))
      .catch((seedError) => {
        console.error(
          'âŒ Error seeding admin request cache after Chemist Masters MV creation:',
          seedError
        );
      });

    return httpResponse;
  } catch (error) {
    console.error('âŒ Unexpected error creating Chemist Masters materialized view:', error);
    await setFailed({
      reportKey,
      errorMessage: error?.message ?? String(error),
      executionDurationMs: Date.now() - startMs,
    });

    return errorResponse(
      res,
      'Unexpected error while creating Chemist Masters materialized view',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};
//#endregion [Create Chemist Masters Materialized View]
