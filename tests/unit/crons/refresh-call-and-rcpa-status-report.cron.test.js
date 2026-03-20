import { jest } from '@jest/globals';

const CRON_PATH =
  '../../../src/modules/materialized-view/crons/refresh-call-and-rcpa-status-report.cron.js';

describe('refresh-call-and-rcpa-status-report.cron', () => {
  let scheduleMock;
  let createCallAndRcpaStatusReportS3MVMock;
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
    createCallAndRcpaStatusReportS3MVMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();

    jest.resetModules();

    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME = '0 0 * * *';

    jest.unstable_mockModule('node-cron', () => ({
      default: {
        schedule: scheduleMock,
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report-s3.service.js',
      () => ({
        createCallAndRcpaStatusReportS3MV: createCallAndRcpaStatusReportS3MVMock,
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
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '0';
    await importCron();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    await scheduledFn();

    expect(createCallAndRcpaStatusReportS3MVMock).not.toHaveBeenCalled();
    expect(auditLogMock).not.toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.anything()
    );
  });

  test('runs cron successfully when enabled and runs admin cache seed after MV refresh', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createCallAndRcpaStatusReportS3MVMock.mockResolvedValue({
      success: true,
      recordCount: 5,
    });

    await scheduledFn();

    expect(createCallAndRcpaStatusReportS3MVMock).toHaveBeenCalledTimes(1);

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.stringContaining('refresh-call-and-rcpa-status-report-mv')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 5')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-call-and-rcpa-status-report-mv: Job completed'),
      expect.any(Object)
    );

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledTimes(1);
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['call_and_rcpa_report']);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-call-and-rcpa-status-report-mv: Admin cache seed completed for ["call_and_rcpa_report"]'
      )
    );
  });

  test('audits Records: 0 when service succeeds without recordCount', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    await importCron();
    createCallAndRcpaStatusReportS3MVMock.mockResolvedValue({ success: true });

    await scheduledFn();

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 0')
    );
  });

  test('treats unsuccessful service response as failure', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createCallAndRcpaStatusReportS3MVMock.mockResolvedValue({
      success: false,
      message: 'MV refresh failed',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-call-and-rcpa-status-report-mv: Job failed - MV refresh failed'
      ),
      expect.objectContaining({
        error: 'MV refresh failed',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-call-and-rcpa-status-report-mv')
    );
  });

  test('logs and audits failure when service throws', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createCallAndRcpaStatusReportS3MVMock.mockRejectedValue(
      new Error('Call and RCPA MV failure')
    );

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-call-and-rcpa-status-report-mv: Job failed - Call and RCPA MV failure'
      ),
      expect.objectContaining({
        error: 'Call and RCPA MV failure',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-call-and-rcpa-status-report-mv')
    );
  });

  test('when admin cache seed fails after MV refresh, logs and audits API_FAILURE', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createCallAndRcpaStatusReportS3MVMock.mockResolvedValue({
      success: true,
      recordCount: 5,
    });
    seedAdminRequestCacheForReportsMock.mockRejectedValue(
      new Error('Cache seed failed')
    );

    await scheduledFn();

    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith([
      'call_and_rcpa_report',
    ]);
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-call-and-rcpa-status-report-mv: Post-refresh step failed - Cache seed failed'
      ),
      expect.objectContaining({ error: 'Cache seed failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Admin cache seed failed after MV refresh for ["call_and_rcpa_report"]: Cache seed failed'
    );
  });

  test('uses default cron time and default failure message when env/message are missing', async () => {
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_ENABLED = '1';
    process.env.CALL_AND_RCPA_STATUS_REPORT_MV_CRON_TIME = '';
    await importCron();
    createCallAndRcpaStatusReportS3MVMock.mockResolvedValue({ success: false });

    expect(scheduleMock).toHaveBeenCalledWith('0 0 * * *', expect.any(Function), expect.any(Object));

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-call-and-rcpa-status-report-mv: Job failed - Call and RCPA Status Report MV refresh failed'
      ),
      expect.objectContaining({
        error: 'Call and RCPA Status Report MV refresh failed',
      })
    );
  });
});


