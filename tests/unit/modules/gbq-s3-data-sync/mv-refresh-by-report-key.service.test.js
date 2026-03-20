/**
 * Unit tests for mv-refresh-by-report-key.service.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/gbq-s3-data-sync/services/mv-refresh-by-report-key.service.js';

describe('mv-refresh-by-report-key.service', () => {
  let loggerMock;
  let refreshMaterializedViewsFromS3ServiceMock;
  let createDailyCallDetailReportS3MVMock;
  let createCallAndRcpaStatusReportS3MVMock;
  let createSampleAndPromoReportMVMock;
  let createCampaignReportS3MVMock;
  let createChemistMastersMVMock;
  let createRcpaReportS3MVMock;
  let createHcpMastersS3MVMock;

  const importService = async () => {
    jest.resetModules();
    loggerMock = { error: jest.fn(), info: jest.fn(), warn: jest.fn() };
    refreshMaterializedViewsFromS3ServiceMock = jest.fn();
    createDailyCallDetailReportS3MVMock = jest.fn();
    createCallAndRcpaStatusReportS3MVMock = jest.fn();
    createSampleAndPromoReportMVMock = jest.fn();
    createCampaignReportS3MVMock = jest.fn();
    createChemistMastersMVMock = jest.fn();
    createRcpaReportS3MVMock = jest.fn();
    createHcpMastersS3MVMock = jest.fn();

    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-astra-report-s3.service.js', () => ({
      refreshMaterializedViewsFromS3Service: refreshMaterializedViewsFromS3ServiceMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-daily-call-detail-report-s3.service.js', () => ({
      createDailyCallDetailReportS3MV: createDailyCallDetailReportS3MVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report-s3.service.js', () => ({
      createCallAndRcpaStatusReportS3MV: createCallAndRcpaStatusReportS3MVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-sample-and-promo-report-s3.service.js', () => ({
      createSampleAndPromoReportS3MV: createSampleAndPromoReportMVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-campaign-report-s3.service.js', () => ({
      createCampaignReportS3MV: createCampaignReportS3MVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-chemist-masters.service.js', () => ({
      createChemistMastersMV: createChemistMastersMVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-rcpa-report-s3.service.js', () => ({
      createRcpaReportS3MV: createRcpaReportS3MVMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-hcp-masters-s3.service.js', () => ({
      createHcpMastersS3MV: createHcpMastersS3MVMock,
    }));

    return import(SERVICE_PATH);
  };

  describe('refreshMaterializedViewByReportKey', () => {
    test('returns error when processName is missing', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();

      const result = await refreshMaterializedViewByReportKey();

      expect(loggerMock.error).toHaveBeenCalledWith('[MV Refresh] No process_name provided');
      expect(result).toEqual({
        success: false,
        message: 'process_name is required',
        recordCount: 0,
      });
    });

    test('returns error when processName is empty string', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();

      const result = await refreshMaterializedViewByReportKey('');

      expect(loggerMock.error).toHaveBeenCalledWith('[MV Refresh] No process_name provided');
      expect(result.success).toBe(false);
    });

    test('ASTRA_REPORT calls refreshMaterializedViewsFromS3Service and returns aggregated recordCount', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      refreshMaterializedViewsFromS3ServiceMock.mockResolvedValue({
        message: 'OK',
        roles: { TM: { recordCount: 10 }, ASM: { recordCount: 20 }, RSM: { recordCount: 15 } },
      });

      const result = await refreshMaterializedViewByReportKey('ASTRA_REPORT');

      expect(loggerMock.info).toHaveBeenCalledWith('[MV Refresh] Starting materialized view refresh for process_name: ASTRA_REPORT');
      expect(loggerMock.info).toHaveBeenCalledWith('[MV Refresh] Refreshing Astra Report S3 MVs for all roles (TM, ASM, RSM)');
      expect(refreshMaterializedViewsFromS3ServiceMock).toHaveBeenCalledWith({ calledFromCron: true });
      expect(result).toEqual({
        success: true,
        message: 'OK',
        recordCount: 45,
        details: { TM: { recordCount: 10 }, ASM: { recordCount: 20 }, RSM: { recordCount: 15 } },
      });
    });

    test('ASTRA_REPORT uses default message when result.message is missing', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      refreshMaterializedViewsFromS3ServiceMock.mockResolvedValue({ roles: {} });

      const result = await refreshMaterializedViewByReportKey('astra_report');

      expect(result.message).toBe('Astra Report S3 materialized views refreshed successfully');
      expect(result.recordCount).toBe(0);
    });

    test('ASTRA_REPORT treats missing role recordCount as zero', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      refreshMaterializedViewsFromS3ServiceMock.mockResolvedValue({
        message: 'OK',
        roles: { TM: {}, ASM: { recordCount: 2 } },
      });

      const result = await refreshMaterializedViewByReportKey('ASTRA_REPORT');

      expect(result.recordCount).toBe(2);
      expect(result.details).toEqual({ TM: {}, ASM: { recordCount: 2 } });
    });

    test('ASTRA_REPORT handles missing roles payload', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      refreshMaterializedViewsFromS3ServiceMock.mockResolvedValue({ message: 'OK' });

      const result = await refreshMaterializedViewByReportKey('ASTRA_REPORT');

      expect(result).toEqual({
        success: true,
        message: 'OK',
        recordCount: 0,
        details: undefined,
      });
    });

    test('DAILY_CALL_REPORT calls createDailyCallDetailReportS3MV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, message: 'Done', recordCount: 100 };
      createDailyCallDetailReportS3MVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('DAILY_CALL_REPORT');

      expect(createDailyCallDetailReportS3MVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('CALL_RCPA calls createCallAndRcpaStatusReportS3MV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 50 };
      createCallAndRcpaStatusReportS3MVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('call_rcpa');

      expect(createCallAndRcpaStatusReportS3MVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('SAMPLE_AND_PROMO calls createSampleAndPromoReportMV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 30 };
      createSampleAndPromoReportMVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('sample_and_promo');

      expect(createSampleAndPromoReportMVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('CAMPAIGN_REPORT calls createCampaignReportS3MV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 11 };
      createCampaignReportS3MVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('campaign_report');

      expect(createCampaignReportS3MVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('CHEMIST_LIST calls createChemistMastersMV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 12 };
      createChemistMastersMVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('chemist_list');

      expect(createChemistMastersMVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('RCPA calls createRcpaReportS3MV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 13 };
      createRcpaReportS3MVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('rcpa');

      expect(createRcpaReportS3MVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('TM_DOCTOR_LIST calls createHcpMastersS3MV and returns result', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      const mvResult = { success: true, recordCount: 14 };
      createHcpMastersS3MVMock.mockResolvedValue(mvResult);

      const result = await refreshMaterializedViewByReportKey('tm_doctor_list');

      expect(createHcpMastersS3MVMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(mvResult);
    });

    test('unknown processName returns failure and logs warn', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();

      const result = await refreshMaterializedViewByReportKey('UNKNOWN_REPORT');

      expect(loggerMock.warn).toHaveBeenCalledWith('[MV Refresh] Unknown process_name: UNKNOWN_REPORT');
      expect(result).toEqual({
        success: false,
        message: 'Unknown process_name: UNKNOWN_REPORT. No materialized view refresh available.',
        recordCount: 0,
      });
    });

    test('when service throws, returns failure and logs error', async () => {
      const { refreshMaterializedViewByReportKey } = await importService();
      createDailyCallDetailReportS3MVMock.mockRejectedValue(new Error('MV failed'));

      const result = await refreshMaterializedViewByReportKey('DAILY_CALL_REPORT');

      expect(loggerMock.error).toHaveBeenCalledWith(
        '[MV Refresh] Failed to refresh materialized view for process_name: DAILY_CALL_REPORT',
        expect.objectContaining({ error: 'MV failed' })
      );
      expect(result).toEqual({
        success: false,
        message: 'Failed to refresh materialized view: MV failed',
        recordCount: 0,
        error: 'MV failed',
      });
    });
  });

  describe('getMaterializedViewNames', () => {
    test('returns array for ASTRA_REPORT', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('ASTRA_REPORT')).toEqual([
        'mv_tm_astra_report',
        'mv_asm_astra_report',
        'mv_rsm_astra_report',
      ]);
    });

    test('returns string for DAILY_CALL_REPORT', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('DAILY_CALL_REPORT')).toBe('mv_daily_call_detail_report');
    });

    test('returns string for CALL_RCPA', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('CALL_RCPA')).toBe('mv_call_and_rcpa_status_report');
    });

    test('returns string for SAMPLE_AND_PROMO', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('SAMPLE_AND_PROMO')).toBe('mv_sample_and_promo_report');
    });

    test('returns string for CAMPAIGN_REPORT, RCPA and TM_DOCTOR_LIST', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('CAMPAIGN_REPORT')).toBe('mv_campaign_report');
      expect(getMaterializedViewNames('RCPA')).toBe('mv_rcpa_report_s3');
      expect(getMaterializedViewNames('TM_DOCTOR_LIST')).toBe('mv_hcp_masters');
    });

    test('returns null for unknown and normalizes to uppercase', async () => {
      const { getMaterializedViewNames } = await importService();
      expect(getMaterializedViewNames('unknown')).toBeNull();
      expect(getMaterializedViewNames('astra_report')).toEqual([
        'mv_tm_astra_report',
        'mv_asm_astra_report',
        'mv_rsm_astra_report',
      ]);
    });
  });
});
