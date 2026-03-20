import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/materialized-view/services/gbq-trigger-mv.service.js';

describe('gbq-trigger-mv.service', () => {
  let getSiteSettingsMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let loggerWarnMock;
  let tryAcquireRunMock;
  let setCompletedMock;
  let setFailedMock;
  let refreshMaterializedViewsServiceMock;
  let createSampleAndPromoReportMVMock;
  let createDailyCallDetailReportMVMock;
  let createCallAndRcpaStatusReportMVMock;
  let seedAdminRequestCacheForReportsMock;
  let createCampaignReportS3MVMock;
  let dbMock;

  const importService = async () => {
    jest.resetModules();

    getSiteSettingsMock = jest.fn();
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    loggerWarnMock = jest.fn();
    tryAcquireRunMock = jest.fn().mockResolvedValue(true);
    setCompletedMock = jest.fn().mockResolvedValue(undefined);
    setFailedMock = jest.fn().mockResolvedValue(undefined);
    refreshMaterializedViewsServiceMock = jest.fn().mockResolvedValue(undefined);
    createSampleAndPromoReportMVMock = jest.fn().mockResolvedValue({ success: true });
    createDailyCallDetailReportMVMock = jest.fn().mockResolvedValue({ success: true });
    createCallAndRcpaStatusReportMVMock = jest.fn().mockResolvedValue({ success: true });
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    createCampaignReportS3MVMock = jest.fn().mockResolvedValue(undefined);
    dbMock = {
      GbqJobsControl: { count: jest.fn() },
      MvJobsControl: { findOne: jest.fn() },
    };

    jest.unstable_mockModule(
      '../../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));
    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: dbMock,
    }));
    jest.unstable_mockModule('sequelize', () => ({
      Op: { gte: Symbol('gte'), lte: Symbol('lte'), iLike: Symbol('iLike') },
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-jobs-control.service.js',
      () => ({
        tryAcquireRun: tryAcquireRunMock,
        setCompleted: setCompletedMock,
        setFailed: setFailedMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-astra-report.service.js',
      () => ({
        refreshMaterializedViewsService: refreshMaterializedViewsServiceMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-sample-and-promo-report.service.js',
      () => ({
        createSampleAndPromoReportMV: createSampleAndPromoReportMVMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-daily-call-detail-report.service.js',
      () => ({
        createDailyCallDetailReportMV: createDailyCallDetailReportMVMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report.service.js',
      () => ({
        createCallAndRcpaStatusReportMV: createCallAndRcpaStatusReportMVMock,
      })
    );
    jest.unstable_mockModule('../../../../src/services/admin-cache-seed.service.js', () => ({
      seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-campaign-report-s3.service.js',
      () => ({
        createCampaignReportS3MV: createCampaignReportS3MVMock,
      })
    );

    return import(SERVICE_PATH);
  };

  test('getGbqTriggerSettings logs metadata and returns settings', async () => {
    const mod = await importService();
    getSiteSettingsMock.mockResolvedValueOnce({
      mv_gbq_trigger_cron_enabled: 'true',
      mv_gbq_trigger_interval_minutes: '12',
      mv_gbq_trigger_job_name: 'LEGACY',
    });

    const result = await mod.getGbqTriggerSettings();

    expect(result.mv_gbq_trigger_job_name).toBe('LEGACY');
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: getGbqTriggerSettings',
      {
        mv_gbq_trigger_cron_enabled: 'true',
        mv_gbq_trigger_interval_minutes: 12,
        hasJobConfig: true,
      }
    );
  });

  test('getGbqTriggerSettings logs and rethrows errors', async () => {
    const mod = await importService();
    const error = new Error('settings failed');
    getSiteSettingsMock.mockRejectedValueOnce(error);

    await expect(mod.getGbqTriggerSettings()).rejects.toThrow('settings failed');
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: getGbqTriggerSettings failed',
      expect.objectContaining({ error: 'settings failed', stack: error.stack })
    );
  });

  test('hasGbqJobCompletedToday returns boolean based on count', async () => {
    const mod = await importService();
    dbMock.GbqJobsControl.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(mod.hasGbqJobCompletedToday('JOB')).resolves.toBe(true);
    await expect(mod.hasGbqJobCompletedToday('JOB')).resolves.toBe(false);
  });

  test('hasMvReportRunToday checks last_success_at bounds', async () => {
    const mod = await importService();
    dbMock.MvJobsControl.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ last_success_at: '2000-01-01T00:00:00.000Z' })
      .mockResolvedValueOnce({ last_success_at: new Date().toISOString() });

    await expect(mod.hasMvReportRunToday('astra_report')).resolves.toBe(false);
    await expect(mod.hasMvReportRunToday('astra_report')).resolves.toBe(false);
    await expect(mod.hasMvReportRunToday('astra_report')).resolves.toBe(true);
  });

  test('runReportRefreshForTrigger returns unknown-report error', async () => {
    const mod = await importService();

    await expect(mod.runReportRefreshForTrigger('unknown')).resolves.toEqual({
      success: false,
      error: 'Unknown reportKey: unknown',
    });
  });

  test('runReportRefreshForTrigger returns acquire failure without running report', async () => {
    const mod = await importService();
    tryAcquireRunMock.mockResolvedValueOnce(false);

    const result = await mod.runReportRefreshForTrigger('astra_report');

    expect(result).toEqual({
      success: false,
      error: 'Could not acquire run for astra_report (already RUNNING)',
    });
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: could not acquire run for astra_report (already RUNNING)'
    );
    expect(refreshMaterializedViewsServiceMock).not.toHaveBeenCalled();
  });

  test('runReportRefreshForTrigger completes astra report and swallows seed failures', async () => {
    const mod = await importService();
    seedAdminRequestCacheForReportsMock.mockRejectedValueOnce(new Error('seed failed'));

    const result = await mod.runReportRefreshForTrigger('astra_report');

    expect(refreshMaterializedViewsServiceMock).toHaveBeenCalledWith({ calledFromCron: true });
    expect(setCompletedMock).toHaveBeenCalled();
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: post-refresh seed failed for astra_report',
      { error: 'seed failed' }
    );
    expect(result).toEqual({ success: true });
  });

  test('runReportRefreshForTrigger fails when report refresh returns unsuccessful payload', async () => {
    const mod = await importService();
    createDailyCallDetailReportMVMock.mockResolvedValueOnce({
      success: false,
      message: 'MV failed',
    });

    const result = await mod.runReportRefreshForTrigger('daily_call_report');

    expect(setFailedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        reportKey: 'daily_call_report',
        errorMessage: 'MV failed',
      })
    );
    expect(result).toEqual({ success: false, error: 'MV failed' });
  });

  test('runReportRefreshForTrigger handles campaign detail refresh', async () => {
    const mod = await importService();

    const result = await mod.runReportRefreshForTrigger('campaign_detail');

    expect(createCampaignReportS3MVMock).toHaveBeenCalled();
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['campaign_detail']);
    expect(result).toEqual({ success: true });
  });

  test('runReportRefreshForTrigger handles sample and RCPA success paths', async () => {
    const mod = await importService();

    await expect(mod.runReportRefreshForTrigger('sample_and_promo')).resolves.toEqual({
      success: true,
    });
    await expect(mod.runReportRefreshForTrigger('call_and_rcpa_report')).resolves.toEqual({
      success: true,
    });

    expect(createSampleAndPromoReportMVMock).toHaveBeenCalled();
    expect(createCallAndRcpaStatusReportMVMock).toHaveBeenCalled();
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['sample_and_promo']);
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['call_and_rcpa_report']);
  });

  test('runReportRefreshForTrigger handles daily success and default RCPA failure message', async () => {
    const mod = await importService();
    createCallAndRcpaStatusReportMVMock.mockResolvedValueOnce({ success: false });

    await expect(mod.runReportRefreshForTrigger('daily_call_report')).resolves.toEqual({
      success: true,
    });
    await expect(mod.runReportRefreshForTrigger('call_and_rcpa_report')).resolves.toEqual({
      success: false,
      error: 'Call and RCPA Status Report MV refresh failed',
    });
  });

  test('runMvRefreshesIfNotRunToday logs start and handles empty config', async () => {
    const mod = await importService();
    const settings = {
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '10',
      mv_gbq_trigger_job_config: '',
      mv_gbq_trigger_job_name: '',
    };

    const result = await mod.runMvRefreshesIfNotRunToday(settings);

    expect(loggerInfoMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: runMvRefreshesIfNotRunToday start',
      expect.objectContaining({
        mv_gbq_trigger_cron_enabled: '1',
        mv_gbq_trigger_interval_minutes: 10,
        configEntries: 0,
      })
    );
    expect(result).toEqual({ ran: [], skipped: [], matchedJobs: [] });
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'GBQ-trigger MV: no job config (mv_gbq_trigger_job_config or mv_gbq_trigger_job_name)'
    );
  });

  test('falls back to legacy config when JSON is invalid and runs/skips mapped reports', async () => {
    const mod = await importService();
    const settings = {
      mv_gbq_trigger_cron_enabled: 'true',
      mv_gbq_trigger_interval_minutes: '61',
      mv_gbq_trigger_job_config: '{bad json',
      mv_gbq_trigger_job_name: 'LEGACY_JOB',
    };
    dbMock.GbqJobsControl.count.mockResolvedValueOnce(1);
    dbMock.MvJobsControl.findOne
      .mockResolvedValueOnce({ last_success_at: '2000-01-01T00:00:00.000Z' })
      .mockResolvedValueOnce({ last_success_at: new Date().toISOString() })
      .mockResolvedValueOnce({ last_success_at: new Date().toISOString() })
      .mockResolvedValueOnce({ last_success_at: new Date().toISOString() })
      .mockResolvedValueOnce({ last_success_at: new Date().toISOString() });

    const result = await mod.runMvRefreshesIfNotRunToday(settings);

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'GBQ-trigger: invalid mv_gbq_trigger_job_config JSON, falling back to legacy job_name',
      { error: expect.any(String) }
    );
    expect(result.matchedJobs).toEqual(['LEGACY_JOB']);
    expect(result.ran).toEqual(['astra_report']);
    expect(result.skipped).toEqual([
      'sample_and_promo',
      'daily_call_report',
      'call_and_rcpa_report',
      'campaign_detail',
    ]);
  });

  test('returns no matched jobs when GBQ jobs are not completed today', async () => {
    const mod = await importService();
    const settings = {
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
      mv_gbq_trigger_job_config: JSON.stringify([
        { job_name: 'J1', mv_reports: ['astra_report'] },
      ]),
    };
    dbMock.GbqJobsControl.count.mockResolvedValueOnce(0);

    const result = await mod.runMvRefreshesIfNotRunToday(settings);

    expect(result).toEqual({ ran: [], skipped: [], matchedJobs: [] });
    expect(loggerInfoMock).toHaveBeenCalledWith('GBQ-trigger MV: no gbq job from config completed today');
  });

  test('returns failure immediately when a matched report refresh fails', async () => {
    const mod = await importService();
    const settings = {
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
      mv_gbq_trigger_job_config: JSON.stringify([
        { job_name: 'J1', mv_reports: ['sample_and_promo', 'daily_call_report'] },
      ]),
    };
    dbMock.GbqJobsControl.count.mockResolvedValueOnce(1);
    dbMock.MvJobsControl.findOne.mockResolvedValueOnce(null);
    createSampleAndPromoReportMVMock.mockResolvedValueOnce({
      success: false,
      message: 'sample failed',
    });

    const result = await mod.runMvRefreshesIfNotRunToday(settings);

    expect(result).toEqual({
      ran: [],
      skipped: [],
      matchedJobs: ['J1'],
      failed: 'sample failed',
    });
    expect(loggerErrorMock).toHaveBeenCalledWith('GBQ-trigger MV: sample_and_promo failed', {
      error: 'sample failed',
    });
  });
});
