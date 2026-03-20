import { jest } from '@jest/globals';

const FACTORY_PATH =
  '../../../src/modules/materialized-view/crons/mv-refresh-cron.factory.js';

describe('mv-refresh-cron.factory', () => {
  let scheduleMock;
  let scheduledFn;
  let auditLogMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let dayjsFormatMock;
  let getOrCreateJobMock;
  let tryAcquireRunMock;
  let setCompletedMock;
  let setFailedMock;
  let setNextRunMock;
  let hasRunSuccessTodayMock;

  const importFactory = async () => {
    scheduleMock = jest.fn((cronExpr, fn) => {
      scheduledFn = fn;
      return { stop: jest.fn() };
    });
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    dayjsFormatMock = jest.fn().mockReturnValue('01-01-2025 00:00:00');

    jest.resetModules();

    jest.unstable_mockModule('node-cron', () => ({
      default: { schedule: scheduleMock },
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

    jest.unstable_mockModule('dayjs', () => {
      const fn = () => ({
        format: dayjsFormatMock,
      });
      fn.format = dayjsFormatMock;
      return { default: fn };
    });

    getOrCreateJobMock = jest.fn().mockResolvedValue(undefined);
    tryAcquireRunMock = jest.fn().mockResolvedValue(true);
    setCompletedMock = jest.fn().mockResolvedValue(undefined);
    setFailedMock = jest.fn().mockResolvedValue(undefined);
    setNextRunMock = jest.fn().mockResolvedValue(undefined);
    hasRunSuccessTodayMock = jest.fn().mockResolvedValue(false);
    jest.unstable_mockModule('../../../src/modules/materialized-view/services/mv-jobs-control.service.js', () => ({
      getOrCreateJob: getOrCreateJobMock,
      tryAcquireRun: tryAcquireRunMock,
      setCompleted: setCompletedMock,
      setFailed: setFailedMock,
      setNextRun: setNextRunMock,
      hasRunSuccessToday: hasRunSuccessTodayMock,
    }));

    const mod = await import(FACTORY_PATH);
    return mod;
  };

  test('createMvRefreshCron schedules job and logs schedule message', async () => {
    const { createMvRefreshCron } = await importFactory();

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-mv-cron',
      reportKey: 'astra_report',
      cronTime: '5 4 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: async () => ({}),
      buildDetails: () => 'ok',
    });

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledWith(
      '5 4 * * *',
      expect.any(Function),
      { timezone: 'Asia/Kolkata' }
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Cron "test-mv-cron" scheduled at 5 4 * * * (Asia/Kolkata)'
    );
  });

  test('scheduled callback skips when disabled via env', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn();

    process.env.TEST_MV_CRON_ENABLED = '0';
    createMvRefreshCron({
      jobName: 'test-skip',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'details',
    });

    await scheduledFn();

    expect(runMock).not.toHaveBeenCalled();
    expect(auditLogMock).not.toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.anything()
    );
  });

  test('scheduled callback runs service and logs completed when enabled', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({ recordCount: 42 });

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-run',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
    });

    await scheduledFn();

    expect(runMock).toHaveBeenCalledTimes(1);
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_STARTED',
      expect.stringContaining('test-run')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_COMPLETED',
      expect.stringContaining('Records: 42')
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('test-run: Job completed'),
      expect.objectContaining({ data: { recordCount: 42 } })
    );
  });

  test('scheduled callback skips with audit when report already ran successfully today', async () => {
    const { createMvRefreshCron } = await importFactory();
    hasRunSuccessTodayMock.mockResolvedValueOnce(true);
    const runMock = jest.fn();

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-skip-today',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'ok',
    });

    await scheduledFn();

    expect(runMock).not.toHaveBeenCalled();
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_SKIPPED',
      expect.stringContaining('already ran successfully today')
    );
    expect(tryAcquireRunMock).not.toHaveBeenCalled();
  });

  test('scheduled callback skips with audit when tryAcquireRun returns false (already RUNNING)', async () => {
    const { createMvRefreshCron } = await importFactory();
    tryAcquireRunMock.mockResolvedValueOnce(false);
    const runMock = jest.fn();

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-skip-running',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'ok',
    });

    await scheduledFn();

    expect(runMock).not.toHaveBeenCalled();
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_SKIPPED',
      expect.stringContaining('already RUNNING')
    );
    expect(setCompletedMock).not.toHaveBeenCalled();
    expect(setFailedMock).not.toHaveBeenCalled();
  });

  test('scheduled callback logs and audits when run() throws', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockRejectedValue(new Error('Service error'));

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-fail',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => '',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('test-fail: Job failed - Service error'),
      expect.objectContaining({
        error: 'Service error',
        stack: expect.any(String),
      })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('test-fail')
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'MV_REFRESH_CRON_FAILED',
      expect.stringContaining('Service error')
    );
  });

  test('scheduled callback handles non-Error throw (errMsg and stack)', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockRejectedValue('plain string error');

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-non-error',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => '',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('test-non-error: Job failed - plain string error'),
      expect.objectContaining({
        error: 'plain string error',
        stack: undefined,
      })
    );
  });

  test('when audit.log rejects, logger.error is called (audit helper catch)', async () => {
    const { createMvRefreshCron } = await importFactory();
    auditLogMock.mockRejectedValueOnce(new Error('audit service down'));

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-audit-fail',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: async () => ({}),
      buildDetails: () => 'done',
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Failed to log audit event MV_REFRESH_CRON_STARTED',
      { error: 'audit service down' }
    );
  });

  test('afterRun is called after run() succeeds and success label is logged', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({ recordCount: 5 });
    const afterRunMock = jest.fn().mockResolvedValue(undefined);

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-after-run',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: (data) => `Records: ${data?.recordCount ?? 0}`,
      afterRun: afterRunMock,
      afterRunSuccessLabel: 'Admin cache seed completed for ["astra_report"]',
      afterRunFailureAuditMessage: 'Admin cache seed failed for ["astra_report"]',
    });

    await scheduledFn();

    expect(afterRunMock).toHaveBeenCalledTimes(1);
    expect(afterRunMock).toHaveBeenCalledWith({ recordCount: 5 });
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('test-after-run: Admin cache seed completed for ["astra_report"]')
    );
  });

  test('afterRun failure is logged and audited, cron still completes', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({});
    const afterRunMock = jest.fn().mockRejectedValue(new Error('Seed failed'));

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-after-run-fail',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'ok',
      afterRun: afterRunMock,
      afterRunSuccessLabel: 'Done',
      afterRunFailureAuditMessage: 'Admin cache seed failed after MV refresh for ["astra_report"]',
    });

    await scheduledFn();

    expect(afterRunMock).toHaveBeenCalledTimes(1);
    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('test-after-run-fail: Post-refresh step failed - Seed failed'),
      expect.objectContaining({ error: 'Seed failed' })
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Admin cache seed failed after MV refresh for ["astra_report"]: Seed failed'
    );
  });

  test('when afterRun is omitted, no post-refresh step runs', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({ x: 1 });

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-no-after',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'done',
    });

    await scheduledFn();

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('test-no-after: Job completed'),
      expect.objectContaining({ data: { x: 1 } })
    );
    expect(loggerInfoMock).not.toHaveBeenCalledWith(
      expect.stringContaining('Admin cache seed completed'),
      expect.anything()
    );
  });

  test('when afterRun is provided but afterRunSuccessLabel is omitted, success label is not logged', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({});
    const afterRunMock = jest.fn().mockResolvedValue(undefined);

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-after-no-label',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'ok',
      afterRun: afterRunMock,
    });

    await scheduledFn();

    expect(afterRunMock).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('test-after-no-label: Job completed'),
      expect.any(Object)
    );
    const successLabelCalls = loggerInfoMock.mock.calls.filter((c) =>
      String(c[0]).includes('Admin cache seed completed')
    );
    expect(successLabelCalls).toHaveLength(0);
  });

  test('when afterRun fails and afterRunFailureAuditMessage is omitted, uses default audit message', async () => {
    const { createMvRefreshCron } = await importFactory();
    const runMock = jest.fn().mockResolvedValue({});
    const afterRunMock = jest.fn().mockRejectedValue(new Error('Step failed'));

    process.env.TEST_MV_CRON_ENABLED = '1';
    createMvRefreshCron({
      jobName: 'test-after-fail-no-msg',
      reportKey: 'astra_report',
      cronTime: '0 0 * * *',
      enabledEnvKey: 'TEST_MV_CRON_ENABLED',
      run: runMock,
      buildDetails: () => 'ok',
      afterRun: afterRunMock,
    });

    await scheduledFn();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('test-after-fail-no-msg: Post-refresh step failed - Step failed'),
      expect.any(Object)
    );
    expect(auditLogMock).toHaveBeenCalledWith(
      'API_FAILURE',
      'Post-refresh step failed for cron test-after-fail-no-msg: Step failed'
    );
  });
});
