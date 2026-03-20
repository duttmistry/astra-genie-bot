import { jest } from '@jest/globals';

const CRON_PATH =
  '../../../src/modules/materialized-view/crons/refresh-sample-and-promo-report.cron.js';

describe('refresh-sample-and-promo-report.cron', () => {
  let scheduleMock;
  let createSampleAndPromoReportS3MVMock;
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
    createSampleAndPromoReportS3MVMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();

    jest.resetModules();

    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_TIME = '0 0 * * *';

    jest.unstable_mockModule('node-cron', () => ({
      default: {
        schedule: scheduleMock,
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/mv-sample-and-promo-report-s3.service.js',
      () => ({
        createSampleAndPromoReportS3MV: createSampleAndPromoReportS3MVMock,
      })
    );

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
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '0';
    await importCron();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    await scheduledFn();

    expect(createSampleAndPromoReportS3MVMock).not.toHaveBeenCalled();
    expect(auditLogMock).not.toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.anything()
    );
  });

  test('runs cron successfully when enabled and runs admin cache seed after MV refresh', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createSampleAndPromoReportS3MVMock.mockResolvedValue({
      success: true,
      recordCount: 12,
    });

    await scheduledFn();

    expect(createSampleAndPromoReportS3MVMock).toHaveBeenCalledTimes(1);

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.stringContaining('refresh-sample-and-promo-report-mv')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 12')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-sample-and-promo-report-mv: Job completed'),
      expect.any(Object)
    );

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledTimes(1);
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['sample_and_promo']);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-sample-and-promo-report-mv: Admin cache seed completed for ["sample_and_promo"]'
      )
    );
  });

  test('audits Records: 0 when service succeeds without recordCount', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    await importCron();
    createSampleAndPromoReportS3MVMock.mockResolvedValue({ success: true });

    await scheduledFn();

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 0')
    );
  });

  test('treats unsuccessful service response as failure', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createSampleAndPromoReportS3MVMock.mockResolvedValue({
      success: false,
      message: 'Sample and Promo MV refresh failed',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-sample-and-promo-report-mv: Job failed - Sample and Promo MV refresh failed'
      ),
      expect.objectContaining({
        error: 'Sample and Promo MV refresh failed',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-sample-and-promo-report-mv')
    );
  });

  test('logs and audits failure when service throws', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createSampleAndPromoReportS3MVMock.mockRejectedValue(
      new Error('Sample MV failure')
    );

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-sample-and-promo-report-mv: Job failed - Sample MV failure'
      ),
      expect.objectContaining({
        error: 'Sample MV failure',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-sample-and-promo-report-mv')
    );
  });

  test('when admin cache seed fails after MV refresh, logs and audits API_FAILURE', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createSampleAndPromoReportS3MVMock.mockResolvedValue({
      success: true,
      recordCount: 12,
    });
    seedAdminRequestCacheForReportsMock.mockRejectedValue(
      new Error('Cache seed failed')
    );

    await scheduledFn();

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith([
      'sample_and_promo',
    ]);
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-sample-and-promo-report-mv: Post-refresh step failed - Cache seed failed'
      ),
      expect.objectContaining({ error: 'Cache seed failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Admin cache seed failed after MV refresh for ["sample_and_promo"]: Cache seed failed'
    );
  });

  test('uses default cron time and default failure message when env/message are missing', async () => {
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_ENABLED = '1';
    process.env.SAMPLE_AND_PROMO_REPORT_MV_CRON_TIME = '';
    await importCron();
    createSampleAndPromoReportS3MVMock.mockResolvedValue({ success: false });

    expect(scheduleMock).toHaveBeenCalledWith('0 0 * * *', expect.any(Function), expect.any(Object));

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-sample-and-promo-report-mv: Job failed - Sample and Promo Report MV refresh failed'
      ),
      expect.objectContaining({
        error: 'Sample and Promo Report MV refresh failed',
      })
    );
  });
});


