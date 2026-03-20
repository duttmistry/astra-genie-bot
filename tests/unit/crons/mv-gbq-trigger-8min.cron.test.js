import { jest } from '@jest/globals';

const CRON_PATH = '../../../src/modules/materialized-view/crons/mv-gbq-trigger-8min.cron.js';

const TICK_CRON = '*/50 * * * *';

describe('mv-gbq-trigger-8min.cron', () => {
  let scheduleMock = jest.fn();
  let getGbqTriggerSettingsMock = jest.fn();
  let runMvRefreshesIfNotRunTodayMock = jest.fn();
  let loggerInfoMock = jest.fn();
  let loggerErrorMock = jest.fn();
  let runCallback;

  const importCron = async () => {
    jest.resetModules();

    scheduleMock = jest.fn((cronExpr, fn) => {
      runCallback = fn;
      return { stop: jest.fn() };
    });
    getGbqTriggerSettingsMock = jest.fn();
    runMvRefreshesIfNotRunTodayMock = jest.fn();

    jest.unstable_mockModule('node-cron', () => ({
      default: {
        schedule: scheduleMock,
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/services/gbq-trigger-mv.service.js',
      () => ({
        getGbqTriggerSettings: getGbqTriggerSettingsMock,
        runMvRefreshesIfNotRunToday: runMvRefreshesIfNotRunTodayMock,
      })
    );

    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: jest.fn(),
        error: loggerErrorMock,
      },
    }));

    return await import(CRON_PATH);
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('startMvGbqTrigger8MinCron schedules with cron_schedule */1 * * * * and logs cron_schedule, timezone', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: [],
      ran: [],
      skipped: [],
    });

    await startMvGbqTrigger8MinCron();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    const [cronExpr, , options] = scheduleMock.mock.calls[0];
    expect(cronExpr).toBe(TICK_CRON);
    expect(options?.timezone).toBe('Asia/Kolkata');

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Cron started'),
      expect.objectContaining({
        cron_schedule: TICK_CRON,
        timezone: 'Asia/Kolkata',
        message: expect.stringContaining('mv_gbq_trigger_interval_minutes'),
      })
    );
  });

  test('tick logs and skips when mv_gbq_trigger_cron_enabled is false', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '0',
      mv_gbq_trigger_interval_minutes: '8',
    });

    await startMvGbqTrigger8MinCron();
    expect(typeof runCallback).toBe('function');

    await runCallback();

    expect(getGbqTriggerSettingsMock).toHaveBeenCalledTimes(1);
    expect(runMvRefreshesIfNotRunTodayMock).not.toHaveBeenCalled();
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Tick skipped: cron disabled'),
      expect.objectContaining({
        cron_schedule: TICK_CRON,
        mv_gbq_trigger_cron_enabled: '0',
        mv_gbq_trigger_interval_minutes: 8,
      })
    );
  });

  test('tick logs and skips when interval not elapsed (next_run_in_seconds)', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: [],
      ran: [],
      skipped: [],
    });

    await startMvGbqTrigger8MinCron();

    await runCallback();
    expect(runMvRefreshesIfNotRunTodayMock).toHaveBeenCalledTimes(1);

    runMvRefreshesIfNotRunTodayMock.mockClear();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
    });

    await runCallback();

    expect(runMvRefreshesIfNotRunTodayMock).not.toHaveBeenCalled();
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Tick skipped: interval not elapsed'),
      expect.objectContaining({
        cron_schedule: TICK_CRON,
        mv_gbq_trigger_cron_enabled: 'true',
        mv_gbq_trigger_interval_minutes: 8,
        next_run_in_seconds: expect.any(Number),
      })
    );
  });

  test('tick executes and logs Executing GBQ+MV run with mv_gbq_trigger_interval_minutes and mv_gbq_trigger_cron_enabled', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '5',
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: ['JOB_A'],
      ran: ['astra_report'],
      skipped: [],
    });

    await startMvGbqTrigger8MinCron();
    await runCallback();

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Executing GBQ+MV run'),
      expect.objectContaining({
        cron_schedule: TICK_CRON,
        mv_gbq_trigger_cron_enabled: 'true',
        mv_gbq_trigger_interval_minutes: 5,
      })
    );
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Done'),
      expect.objectContaining({
        matchedJobs: ['JOB_A'],
        ran: ['astra_report'],
        skipped: [],
      })
    );
  });

  test('tick logs error with cron_schedule when getGbqTriggerSettings throws', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockRejectedValue(new Error('DB connection failed'));

    await startMvGbqTrigger8MinCron();
    await runCallback();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('Error'),
      expect.objectContaining({
        error: 'DB connection failed',
        cron_schedule: TICK_CRON,
        stack: expect.any(String),
      })
    );
    expect(runMvRefreshesIfNotRunTodayMock).not.toHaveBeenCalled();
  });

  test('stopMvGbqTrigger8MinCron stops job and logs cron_schedule', async () => {
    const { startMvGbqTrigger8MinCron, stopMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: [],
      ran: [],
      skipped: [],
    });

    await startMvGbqTrigger8MinCron();
    const cronInstance = scheduleMock.mock.results[0]?.value;
    stopMvGbqTrigger8MinCron();

    expect(cronInstance.stop).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('Stopped'),
      expect.objectContaining({ cron_schedule: TICK_CRON })
    );
  });

  test('startMvGbqTrigger8MinCron stops existing instance when called again', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: [],
      ran: [],
      skipped: [],
    });

    await startMvGbqTrigger8MinCron();
    const firstInstance = scheduleMock.mock.results[0]?.value;
    await startMvGbqTrigger8MinCron();

    expect(firstInstance.stop).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledTimes(2);
  });

  test('chain failed logs error with failed report', async () => {
    const { startMvGbqTrigger8MinCron } = await importCron();
    getGbqTriggerSettingsMock.mockResolvedValue({
      mv_gbq_trigger_cron_enabled: '1',
      mv_gbq_trigger_interval_minutes: '8',
      mv_gbq_trigger_job_config: JSON.stringify([{ job_name: 'J', mv_reports: ['astra_report'] }]),
    });
    runMvRefreshesIfNotRunTodayMock.mockResolvedValue({
      matchedJobs: ['J'],
      ran: [],
      skipped: [],
      failed: 'Refresh failed',
    });

    await startMvGbqTrigger8MinCron();
    await runCallback();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('Chain failed at a report'),
      expect.objectContaining({ error: 'Refresh failed' })
    );
  });
});
