import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../src/services/admin-cache-seed.service.js';

describe('admin-cache-seed.service', () => {
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let getSiteSettingsMock;
  let executeReportWithQueueMock;
  let findAllUserGroupReportMappingMock;
  let findAllReportMasterMock;

  beforeEach(() => {
    jest.resetModules();

    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();
    getSiteSettingsMock = jest.fn();
    executeReportWithQueueMock = jest.fn().mockResolvedValue(undefined);
    findAllUserGroupReportMappingMock = jest.fn();
    findAllReportMasterMock = jest.fn();
  });

  const importService = async () => {
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/site-settings/services/site-setting.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );

    jest.unstable_mockModule('../../../src/modules/reports/core/report-handler.base.js', () => ({
      executeReportWithQueue: executeReportWithQueueMock,
    }));

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        UserGroupReportMapping: {
          findAll: findAllUserGroupReportMappingMock,
        },
        ReportMaster: {
          findAll: findAllReportMasterMock,
        },
      },
    }));

    const mod = await import(SERVICE_PATH);
    return mod;
  };

  test('returns early when admin cache seed is disabled', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [{ key: 'admin_cache_seed_enabled', value: '0' }],
    });

    const { seedAdminRequestCacheForReports } = await importService();

    await expect(seedAdminRequestCacheForReports()).resolves.toBeUndefined();

    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Admin cache seed is disabled via site_settings (admin_cache_seed_enabled !== "1")'
    );
    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });

  test('skips when admin email is missing even if enabled', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: '' },
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports();

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Admin cache seed is enabled but admin_cache_admin_email is not configured or empty. Skipping admin cache seed.'
    );
    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });

  test('skips when no valid filter options are present', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: 'admin@example.com' },
        { key: 'available_filters', value: JSON.stringify([{ foo: 'bar' }]) },
      ],
    });

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports();

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Admin cache seed has no valid filter options (filter_option_key) from site_settings. Skipping admin cache seed.'
    );
    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });

  test('skips when no report keys are resolved', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: 'admin@example.com' },
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });

    findAllUserGroupReportMappingMock.mockResolvedValue([]);
    findAllReportMasterMock.mockResolvedValue([]);

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports();

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Admin cache seed found no report keys to process. Skipping admin cache seed.'
    );
    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });

  test('executes admin cache seed for resolved report and filter combinations and logs failures', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: ' admin@example.com ' },
        {
          key: 'available_filters',
          value: JSON.stringify([
            { filter_option_key: 'current_month' },
            { filter_option_key: 'last_month' },
          ]),
        },
      ],
    });

    findAllUserGroupReportMappingMock.mockResolvedValue([
      { report_key: 'astra_report' },
      { report_key: 'sample-and-promo-report' },
    ]);

    findAllReportMasterMock.mockResolvedValue([
      { key: 'astra_report' },
      { key: 'sample-and-promo-report' },
    ]);

    // First combination succeeds, second fails
    executeReportWithQueueMock
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Execution failed'));

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports();

    // 2 reports * 2 month options = 4 combinations
    expect(executeReportWithQueueMock).toHaveBeenCalledTimes(4);

    // Verify payload shape for one call
    const firstCallArgs = executeReportWithQueueMock.mock.calls[0][0];
    expect(firstCallArgs).toMatchObject({
      email: 'admin@example.com',
      filters: { month: 'current_month' },
      reportKey: 'astra_report',
    });

    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Admin request cache seed completed for all configured reports and filters',
      expect.objectContaining({
        reportCount: 2,
        filterOptionCount: 2,
      })
    );

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Admin cache seed execution failed for combination',
      expect.objectContaining({
        reportKey: expect.any(String),
        monthKey: expect.any(String),
        error: 'Execution failed',
      })
    );
  });

  test('handles invalid JSON overrides in site settings gracefully', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: ' admin@example.com ' },
        { key: 'admin_cache_seed_filters_override', value: 'not-json' },
        { key: 'admin_cache_seed_reports_override', value: 'also-not-json' },
        { key: 'available_filters', value: 'still-not-json' },
      ],
    });

    findAllUserGroupReportMappingMock.mockResolvedValue([]);
    findAllReportMasterMock.mockResolvedValue([]);

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports();

    const warnMessages = loggerWarnMock.mock.calls.map(([msg]) => msg);

    expect(warnMessages).toEqual(
      expect.arrayContaining([
        'admin_cache_seed_reports_override has invalid JSON, ignoring override',
        'admin_cache_seed_filters_override has invalid JSON, falling back to available_filters',
        'available_filters in site_settings has invalid JSON, no filters will be used for admin cache seed',
        'Admin cache seed has no valid filter options (filter_option_key) from site_settings. Skipping admin cache seed.',
      ])
    );

    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });

  test('handles database errors when resolving report keys gracefully', async () => {
    getSiteSettingsMock.mockResolvedValue({
      data: [
        { key: 'admin_cache_seed_enabled', value: '1' },
        { key: 'admin_cache_admin_email', value: 'admin@example.com' },
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });

    findAllUserGroupReportMappingMock.mockRejectedValue(new Error('DB failure'));

    const { seedAdminRequestCacheForReports } = await importService();

    await seedAdminRequestCacheForReports(['astra_report']);

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Failed to load report keys for admin cache seed',
      expect.objectContaining({
        error: 'DB failure',
      })
    );

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Admin cache seed found no report keys to process. Skipping admin cache seed.'
    );

    expect(executeReportWithQueueMock).not.toHaveBeenCalled();
  });
});


