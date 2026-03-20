/**
 * Materialized View Refresh Service by Report Key
 * Maps report_key to appropriate materialized view refresh function
 * Uses S3 tables as source for materialized views
 */

import logger from '../../../utils/logger.js';
import { refreshMaterializedViewsFromS3Service } from '../../materialized-view/services/mv-astra-report-s3.service.js';
import { createCallAndRcpaStatusReportS3MV } from '../../materialized-view/services/mv-call-and-rcpa-status-report-s3.service.js';
import { createDailyCallDetailReportS3MV } from '../../materialized-view/services/mv-daily-call-detail-report-s3.service.js';
import { createSampleAndPromoReportS3MV } from '../../materialized-view/services/mv-sample-and-promo-report-s3.service.js';
import { createCampaignReportS3MV } from '../../materialized-view/services/mv-campaign-report-s3.service.js';
import { createChemistMastersMV } from '../../materialized-view/services/mv-chemist-masters.service.js';
import { createRcpaReportS3MV } from '../../materialized-view/services/mv-rcpa-report-s3.service.js';
import { createHcpMastersS3MV } from '../../materialized-view/services/mv-hcp-masters-s3.service.js';

/**
 * Refresh materialized view based on process_name
 * 
 * @param {string} processName - The process name (ASTRA_REPORT, DAILY_CALL_REPORT, CALL_RCPA, SAMPLE_AND_PROMO)
 * @returns {Promise<Object>} Result object with success status, message, and record count
 */
export const refreshMaterializedViewByReportKey = async (processName) => {
  if (!processName) {
    logger.error('[MV Refresh] No process_name provided');
    return {
      success: false,
      message: 'process_name is required',
      recordCount: 0,
    };
  }

  logger.info(`[MV Refresh] Starting materialized view refresh for process_name: ${processName}`);

  try {
    let result;

    switch (processName?.toUpperCase()) {
      case 'ASTRA_REPORT':
        // Astra report has multiple role-based MVs from S3 table
        logger.info('[MV Refresh] Refreshing Astra Report S3 MVs for all roles (TM, ASM, RSM)');
        result = await refreshMaterializedViewsFromS3Service({ calledFromCron: true });

        // Transform the result to match the expected format
        const totalRecords = Object.values(result.roles || {}).reduce(
          (sum, role) => sum + (role.recordCount || 0),
          0
        );

        return {
          success: true,
          message: result.message || 'Astra Report S3 materialized views refreshed successfully',
          recordCount: totalRecords,
          details: result.roles,
        };

      case 'DAILY_CALL_REPORT':
        logger.info('[MV Refresh] Refreshing Daily Call Detail Report S3 MV');
        result = await createDailyCallDetailReportS3MV();
        return result;

      case 'CALL_RCPA':
        logger.info('[MV Refresh] Refreshing Call and RCPA Status Report S3 MV');
        result = await createCallAndRcpaStatusReportS3MV();
        return result;

      case 'SAMPLE_AND_PROMO':
        logger.info('[MV Refresh] Refreshing Sample and Promo Report S3 MV');
        result = await createSampleAndPromoReportS3MV();
        return result;

      case 'CAMPAIGN_REPORT':
        logger.info('[MV Refresh] Refreshing Campaign Report S3 MV');
        result = await createCampaignReportS3MV();
        return result;

      case 'CHEMIST_LIST':
        logger.info('[MV Refresh] Refreshing Chemist Masters S3 MV');
        result = await createChemistMastersMV();
        return result;

      case 'RCPA':
        logger.info('[MV Refresh] Refreshing RCPA Report S3 MV');
        result = await createRcpaReportS3MV();
        return result;

      case 'TM_DOCTOR_LIST':
        logger.info('[MV Refresh] Refreshing HCP Masters S3 MV');
        result = await createHcpMastersS3MV();
        return result;

      default:
        logger.warn(`[MV Refresh] Unknown process_name: ${processName}`);
        return {
          success: false,
          message: `Unknown process_name: ${processName}. No materialized view refresh available.`,
          recordCount: 0,
        };
    }
  } catch (error) {
    logger.error(`[MV Refresh] Failed to refresh materialized view for process_name: ${processName}`, {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: `Failed to refresh materialized view: ${error.message}`,
      recordCount: 0,
      error: error.message,
    };
  }
};

/**
 * Get the materialized view name(s) for a given process_name
 * Useful for logging or debugging
 * 
 * @param {string} processName - The process name
 * @returns {string|string[]} The materialized view name(s)
 */
export const getMaterializedViewNames = (processName) => {
  switch (processName?.toUpperCase()) {
    case 'ASTRA_REPORT':
      return ['mv_tm_astra_report', 'mv_asm_astra_report', 'mv_rsm_astra_report'];
    case 'DAILY_CALL_REPORT':
      return 'mv_daily_call_detail_report';
    case 'CALL_RCPA':
      return 'mv_call_and_rcpa_status_report';
    case 'RCPA':
      return 'mv_rcpa_report_s3';
    case 'TM_DOCTOR_LIST':
      return 'mv_hcp_masters';
    case 'SAMPLE_AND_PROMO':
      return 'mv_sample_and_promo_report';
    case 'CAMPAIGN_REPORT':
      return 'mv_campaign_report';
    default:
      return null;
  }
};
