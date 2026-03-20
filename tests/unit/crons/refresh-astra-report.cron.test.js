import { jest } from '@jest/globals';

const CRON_PATH =
  '../../../src/modules/materialized-view/crons/refresh-astra-report.cron.js';

describe('refresh-astra-report.cron', () => {
  let scheduleMock;
  let refreshMaterializedViewsServiceMock;
  let resolveMVNameMock;
  let seedAdminRequestCacheForReportsMock;
  let auditLogMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let scheduledFn;

  const importCron = async () => {
    scheduleMock = jest.fn((cronExpr, fn) => {
      scheduledFn = fn;
      return { stop: jest.fn() };
    });
    refreshMaterializedViewsServiceMock = jest.fn();
    resolveMVNameMock = jest.fn((role) => `mv_${role}`);
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();

    jest.resetModules();

    process.env.ASTRA_REPORT_MV_CRON_TIME = '0 0 * * *';

    jest.unstable_mockModule('node-cron', () => ({
      default: {
        schedule: scheduleMock,
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/mv-astra-report-s3.service.js',
      () => ({
        refreshMaterializedViewsFromS3Service: refreshMaterializedViewsServiceMock,
      })
    );

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      resolveMVName: resolveMVNameMock,
      ASTRA_REPORT_ROLES: ['PSR', 'ASM', 'RSM'],
    }));

    jest.unstable_mockModule('../../../src/services/admin-cache-seed.service.js', () => ({
      seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
    }));

    jest.unstable_mockModule('../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: {
        log: auditLogMock,
      },
    }));

    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        error: loggerErrorMock,
      },
    }));

    jest.unstable_mockModule('../../../src/modules/materialized-view/services/mv-jobs-control.service.js', () => ({
      getOrCreateJob: jest.fn().mockResolvedValue(undefined),
      tryAcquireRun: jest.fn().mockResolvedValue(true),
      setCompleted: jest.fn().mockResolvedValue(undefined),
      setFailed: jest.fn().mockResolvedValue(undefined),
      setNextRun: jest.fn().mockResolvedValue(undefined),
      hasRunSuccessToday: jest.fn().mockResolvedValue(false),
    }));

    await import(CRON_PATH);
  };

  test('skips cron when disabled via env', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '0';
    await importCron();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    await scheduledFn();

    expect(refreshMaterializedViewsServiceMock).not.toHaveBeenCalled();
    expect(auditLogMock).not.toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.anything()
    );
  });

  test('runs cron successfully when enabled and runs admin cache seed after MV refresh', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    refreshMaterializedViewsServiceMock.mockResolvedValue({
      roles: {
        ASM: { recordCount: 10 },
      },
    });

    await scheduledFn();

    expect(refreshMaterializedViewsServiceMock).toHaveBeenCalledWith({
      calledFromCron: true,
    });

    expect(resolveMVNameMock).toHaveBeenCalledWith('ASM');

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.stringContaining('refresh-astra-report-mv')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Role ASM: MV mv_ASM created with 10 records')
    );

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-astra-report-mv: Job completed'),
      expect.any(Object)
    );

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledTimes(1);
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['astra_report']);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-astra-report-mv: Admin cache seed completed for ["astra_report"]')
    );
  });

  test('buildDetails returns "Astra Report refreshed" when data has no roles', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    refreshMaterializedViewsServiceMock.mockResolvedValue({});

    await scheduledFn();

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Astra Report refreshed')
    );
  });

  test('buildDetails falls back to 0 records when a role recordCount is missing', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    refreshMaterializedViewsServiceMock.mockResolvedValue({
      roles: {
        ASM: {},
      },
    });

    await scheduledFn();

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Role ASM: MV mv_ASM created with 0 records')
    );
  });

  test('logs and audits failure when service throws', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    refreshMaterializedViewsServiceMock.mockRejectedValue(
      new Error('Service failure')
    );

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-astra-report-mv: Job failed - Service failure'),
      expect.objectContaining({
        error: 'Service failure',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-astra-report-mv')
    );
  });

  test('when admin cache seed fails after MV refresh, logs and audits API_FAILURE', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    refreshMaterializedViewsServiceMock.mockResolvedValue({ roles: {} });
    seedAdminRequestCacheForReportsMock.mockRejectedValue(new Error('Cache seed failed'));

    await scheduledFn();

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['astra_report']);
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-astra-report-mv: Post-refresh step failed - Cache seed failed'),
      expect.objectContaining({ error: 'Cache seed failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Admin cache seed failed after MV refresh for ["astra_report"]: Cache seed failed'
    );
  });

  test('uses default cron expression when env var is empty', async () => {
    process.env.ASTRA_REPORT_MV_CRON_ENABLED = '0';
    process.env.ASTRA_REPORT_MV_CRON_TIME = '';
    await importCron();

    expect(scheduleMock).toHaveBeenCalledWith('0 0 * * *', expect.any(Function), expect.any(Object));
  });
});


