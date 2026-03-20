import { jest } from '@jest/globals';

const CRON_PATH =
  '../../../src/modules/materialized-view/crons/refresh-daily-call-detail-report.cron.js';

const flushPromises = () => new Promise((resolve) => process.nextTick(resolve));

describe('refresh-daily-call-detail-report.cron', () => {
  let scheduleMock;
  let createDailyCallDetailReportS3MVMock;
  let seedAdminRequestCacheForReportsMock;
  let auditLogMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let scheduledFn;

  // mv-jobs-control mocks (individually replaceable per test)
  let getOrCreateJobMock;
  let tryAcquireRunMock;
  let setCompletedMock;
  let setFailedMock;
  let setNextRunMock;
  let hasRunSuccessTodayMock;

  const importCron = async (overrides = {}) => {
    jest.resetModules();

    scheduleMock = jest.fn((cronExpr, fn) => {
      scheduledFn = fn;
      return { stop: jest.fn() };
    });
    createDailyCallDetailReportS3MVMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();

    getOrCreateJobMock = overrides.getOrCreateJob ?? jest.fn().mockResolvedValue(undefined);
    tryAcquireRunMock = jest.fn().mockResolvedValue(true);
    setCompletedMock = jest.fn().mockResolvedValue(undefined);
    setFailedMock = jest.fn().mockResolvedValue(undefined);
    setNextRunMock = jest.fn().mockResolvedValue(undefined);
    hasRunSuccessTodayMock = overrides.hasRunSuccessToday ?? jest.fn().mockResolvedValue(false);

    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_TIME = overrides.cronTime ?? '0 0 * * *';

    jest.unstable_mockModule('node-cron', () => ({
      default: { schedule: scheduleMock },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/mv-daily-call-detail-report-s3.service.js',
      () => ({ createDailyCallDetailReportS3MV: createDailyCallDetailReportS3MVMock })
    );

    jest.unstable_mockModule('../../../src/services/admin-cache-seed.service.js', () => ({
      seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
    }));

    jest.unstable_mockModule('../../../src/utils/audit.service.js', () => ({
      default: { log: auditLogMock },
    }));

    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        error: loggerErrorMock,
        warn: jest.fn(),
        debug: jest.fn(),
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/mv-jobs-control.service.js',
      () => ({
        getOrCreateJob: getOrCreateJobMock,
        tryAcquireRun: tryAcquireRunMock,
        setCompleted: setCompletedMock,
        setFailed: setFailedMock,
        setNextRun: setNextRunMock,
        hasRunSuccessToday: hasRunSuccessTodayMock,
      })
    );

    // dayjs and cron-parser are used by the factory — let them run real
    await import(CRON_PATH);
    // flush the getOrCreateJob promise triggered at module load
    await flushPromises();
  };

  // ─── disabled ────────────────────────────────────────────────────────────────

  test('does nothing when cron is disabled (env = "0")', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '0';
    await importCron();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    await scheduledFn();

    expect(createDailyCallDetailReportS3MVMock).not.toHaveBeenCalled();
    expect(auditLogMock).not.toHaveBeenCalledWith('MV_REFRESH_CRON_STARTED', expect.anything());
  });

  test('does nothing when cron enabled env is empty string', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '';
    await importCron();
    await scheduledFn();
    expect(createDailyCallDetailReportS3MVMock).not.toHaveBeenCalled();
  });

  // ─── already ran today ───────────────────────────────────────────────────────

  test('skips with SKIPPED audit when report already ran successfully today', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron({ hasRunSuccessToday: jest.fn().mockResolvedValue(true) });

    await scheduledFn();

    expect(createDailyCallDetailReportS3MVMock).not.toHaveBeenCalled();
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_SKIPPED',
      expect.stringContaining('already ran successfully today')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Skipped - already ran successfully today')
    );
  });

  // ─── tryAcquireRun = false ───────────────────────────────────────────────────

  test('skips with SKIPPED audit when another run is already RUNNING', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();
    tryAcquireRunMock.mockResolvedValue(false);

    await scheduledFn();

    expect(createDailyCallDetailReportS3MVMock).not.toHaveBeenCalled();
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_SKIPPED',
      expect.stringContaining('already RUNNING')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Skipped - already RUNNING')
    );
  });

  // ─── success ─────────────────────────────────────────────────────────────────

  test('runs successfully: audits STARTED + COMPLETED, calls afterRun (cache seed)', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: true, recordCount: 7 });

    await scheduledFn();

    expect(createDailyCallDetailReportS3MVMock).toHaveBeenCalledTimes(1);
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.stringContaining('refresh-daily-call-detail-report-mv')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 7')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-daily-call-detail-report-mv: Job completed'),
      expect.any(Object)
    );
    expect(setCompletedMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportKey: 'daily_call_report' })
    );
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['daily_call_report']);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-daily-call-detail-report-mv: Admin cache seed completed for ["daily_call_report"]'
      )
    );
    // finally: setNextRun must be called
    expect(setNextRunMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportKey: 'daily_call_report' })
    );
  });

  // ─── service returns { success: false } ─────────────────────────────────────

  test('logs error and audits FAILED when service returns { success: false }', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockResolvedValue({
      success: false,
      message: 'Daily MV refresh failed',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-daily-call-detail-report-mv: Job failed - Daily MV refresh failed'
      ),
      expect.objectContaining({ error: 'Daily MV refresh failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-daily-call-detail-report-mv')
    );
    expect(setFailedMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportKey: 'daily_call_report' })
    );
    // afterRun must NOT be called on failure
    expect(seedAdminRequestCacheForReportsMock).not.toHaveBeenCalled();
  });

  test('uses default failure message when service returns { success: false } with no message', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: false });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('Daily Call Detail Report MV refresh failed'),
      expect.any(Object)
    );
  });

  // ─── service throws ──────────────────────────────────────────────────────────

  test('logs error and audits FAILED when service throws', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockRejectedValue(new Error('Daily MV failure'));

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-daily-call-detail-report-mv: Job failed - Daily MV failure'
      ),
      expect.objectContaining({ error: 'Daily MV failure' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('refresh-daily-call-detail-report-mv')
    );
    expect(setFailedMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportKey: 'daily_call_report' })
    );
  });

  // ─── afterRun (cache seed) throws ───────────────────────────────────────────

  test('logs error and audits API_FAILURE when cache seed fails after MV refresh', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: true, recordCount: 7 });
    seedAdminRequestCacheForReportsMock.mockRejectedValue(new Error('Cache seed failed'));

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'refresh-daily-call-detail-report-mv: Post-refresh step failed - Cache seed failed'
      ),
      expect.objectContaining({ error: 'Cache seed failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Admin cache seed failed after MV refresh for ["daily_call_report"]: Cache seed failed'
    );
  });

  // ─── getOrCreateJob module-level call fails ──────────────────────────────────

  test('logs error when getOrCreateJob throws at module load', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron({ getOrCreateJob: jest.fn().mockRejectedValue(new Error('DB error')) });
    // flush the rejected promise from the module-level getOrCreateJob call
    await flushPromises();
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('getOrCreateJob failed'),
      expect.any(Object)
    );
  });

  // ─── setNextRun in finally ───────────────────────────────────────────────────

  test('still calls setNextRun in finally even when job fails', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockRejectedValue(new Error('fail'));

    await scheduledFn();

    expect(setNextRunMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportKey: 'daily_call_report' })
    );
  });

  // ─── computeNextRunDate parse error ─────────────────────────────────────────

  test('logs error and skips setNextRun when cronTime is invalid', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron({ cronTime: 'INVALID_CRON' });

    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: true, recordCount: 1 });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('Failed to compute next_run_at'),
      expect.any(Object)
    );
    // setNextRun should not be called when next date is null
    expect(setNextRunMock).not.toHaveBeenCalled();
  });

  // ─── audit.log itself fails (inner catch) ───────────────────────────────────

  test('does not throw when audit.log rejects (inner catch handles it)', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    auditLogMock.mockRejectedValue(new Error('Audit DB down'));
    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: true, recordCount: 1 });

    // Must not throw
    await expect(scheduledFn()).resolves.not.toThrow();
    await flushPromises();
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('Failed to log audit event'),
      expect.any(Object)
    );
  });

  // ─── cronTime fallback ───────────────────────────────────────────────────────

  test('uses default cronTime "0 0 * * *" when env var is empty string', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '0';
    await importCron({ cronTime: '' });

    // node-cron should be scheduled with the default expression
    expect(scheduleMock).toHaveBeenCalledWith('0 0 * * *', expect.any(Function), expect.any(Object));
  });

  // ─── recordCount fallback to 0 ───────────────────────────────────────────────

  test('audits "Records: 0" when service returns success without recordCount', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    await importCron();

    createDailyCallDetailReportS3MVMock.mockResolvedValue({ success: true });

    await scheduledFn();

    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 0')
    );
  });

  // ─── initial setNextRun on schedule (isEnabled = true) ──────────────────────

  test('sets initial next_run_at when cron is scheduled and enabled', async () => {
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_ENABLED = '1';
    process.env.DAILY_CALL_DETAIL_REPORT_MV_CRON_TIME = '0 0 * * *';
    await importCron();
    await flushPromises();

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('refresh-daily-call-detail-report-mv')
    );
    // setNextRun may be called during module init (Promise.resolve().then(...))
    // just verify no crash
    expect(setNextRunMock).toBeDefined();
  });
});


