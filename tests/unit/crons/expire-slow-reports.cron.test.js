import { jest } from '@jest/globals';

const CRON_PATH =
  '../../../src/modules/cron-jobs/crons/expire-slow-reports.cron.js';

describe('expire-slow-reports.cron', () => {
  const scheduleMock = jest.fn();
  const isCronEnabledMock = jest.fn();
  const getCronFrequencyMinutesMock = jest.fn();
  const expireOldJobsMock = jest.fn();
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;

  const importCronModule = async () => {
    jest.resetModules();

    // node-cron mock
    const cronJobInstance = {
      stop: jest.fn(),
    };

    scheduleMock.mockReturnValue(cronJobInstance);

    jest.unstable_mockModule('node-cron', () => ({
      default: {
        schedule: scheduleMock,
      },
    }));

    // service mocks
    jest.unstable_mockModule(
      '../../../src/services/export-job-expiration.service.js',
      () => ({
        expireOldJobs: expireOldJobsMock,
        isCronEnabled: isCronEnabledMock,
        getCronFrequencyMinutes: getCronFrequencyMinutesMock,
      })
    );

    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    const mod = await import(CRON_PATH);
    return { ...mod, cronJobInstance };
  };

  test('schedules cron with correct expression based on minutes (minutesToCronExpression)', async () => {
    isCronEnabledMock.mockResolvedValueOnce(true);
    getCronFrequencyMinutesMock.mockResolvedValueOnce(5);
    expireOldJobsMock.mockResolvedValueOnce({ success: true, expiredCount: 0 });

    const { initializeCronJob } = await importCronModule();

    await initializeCronJob();

    // First argument to schedule is cron expression derived from minutesToCronExpression
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    const [expression] = scheduleMock.mock.calls[0];
    expect(expression).toBe('*/5 * * * *');
  });

  test('does not schedule cron when disabled', async () => {
    jest.resetModules();
    jest.clearAllMocks();

    isCronEnabledMock.mockReturnValue(false);
    const { initializeCronJob } = await import(
      '../../../src/modules/cron-jobs/crons/expire-slow-reports.cron.js'
    );

    await initializeCronJob();

    expect(scheduleMock).not.toHaveBeenCalled();
  });

  test('restartCronJob restarts with updated settings', async () => {
    isCronEnabledMock.mockResolvedValue(true);
    getCronFrequencyMinutesMock.mockResolvedValue(10);
    expireOldJobsMock.mockResolvedValue({ success: true, expiredCount: 1 });

    const { restartCronJob } = await importCronModule();

    await restartCronJob();

    expect(scheduleMock).toHaveBeenCalled();
  });

  test('cron callback executes expireOldJobs and logs result', async () => {
    isCronEnabledMock.mockResolvedValueOnce(true);
    getCronFrequencyMinutesMock.mockResolvedValueOnce(15);

    // The scheduled callback will be captured via scheduleMock
    let callback;
    scheduleMock.mockImplementationOnce((expr, cb) => {
      callback = cb;
      return { stop: jest.fn() };
    });

    expireOldJobsMock.mockResolvedValueOnce({
      success: true,
      expiredCount: 2,
      timeoutMinutes: 15,
    });

    const { initializeCronJob } = await importCronModule();
    await initializeCronJob();

    // Execute the scheduled callback
    await callback();

    expect(expireOldJobsMock).toHaveBeenCalledTimes(1);
  });

  test('cron callback skips execution when disabled during trigger', async () => {
    scheduleMock.mockReset();
    isCronEnabledMock.mockReset();
    getCronFrequencyMinutesMock.mockReset();
    expireOldJobsMock.mockReset();

    isCronEnabledMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    getCronFrequencyMinutesMock.mockResolvedValueOnce(20);

    let callback;
    scheduleMock.mockImplementationOnce((expr, cb) => {
      callback = cb;
      return { stop: jest.fn() };
    });

    const { initializeCronJob } = await importCronModule();
    await initializeCronJob();

    await callback();

    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Cron job disabled during execution, skipping')
    );
    expect(expireOldJobsMock).not.toHaveBeenCalled();
  });

  test('cron callback logs error when expireOldJobs returns failure', async () => {
    scheduleMock.mockReset();
    isCronEnabledMock.mockReset();
    getCronFrequencyMinutesMock.mockReset();
    expireOldJobsMock.mockReset();
    isCronEnabledMock.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
    getCronFrequencyMinutesMock.mockResolvedValueOnce(15);

    let callback;
    scheduleMock.mockImplementationOnce((expr, cb) => {
      callback = cb;
      return { stop: jest.fn() };
    });

    expireOldJobsMock.mockResolvedValueOnce({
      success: false,
      error: 'DB error',
    });

    const { initializeCronJob } = await importCronModule();
    await initializeCronJob();

    await callback();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Cron job completed with errors'),
      expect.objectContaining({ error: 'DB error' })
    );
  });

  test('initializeCronJob logs error when frequency minutes are invalid', async () => {
    isCronEnabledMock.mockResolvedValueOnce(true);
    getCronFrequencyMinutesMock.mockResolvedValueOnce(0);

    const { initializeCronJob } = await importCronModule();

    await initializeCronJob();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Error starting cron job'),
      expect.objectContaining({
        error: 'Cron frequency must be greater than 0',
      })
    );
  });

  test('getCronJobStatus returns isRunning false when not initialized', async () => {
    const { getCronJobStatus } = await importCronModule();

    const status = getCronJobStatus();

    expect(status).toEqual({
      isRunning: false,
      jobName: 'expire-slow-reports',
      timeZone: 'Asia/Kolkata',
    });
  });

  test('getCronJobStatus returns isRunning true after initializeCronJob', async () => {
    isCronEnabledMock.mockResolvedValue(true);
    getCronFrequencyMinutesMock.mockResolvedValue(5);
    expireOldJobsMock.mockResolvedValue({ success: true, expiredCount: 0 });

    const { initializeCronJob, getCronJobStatus } = await importCronModule();
    await initializeCronJob();

    const status = getCronJobStatus();

    expect(status.isRunning).toBe(true);
    expect(status.jobName).toBe('expire-slow-reports');
    expect(status.timeZone).toBe('Asia/Kolkata');
  });

  test('stopCronJob stops and logs when job is running', async () => {
    isCronEnabledMock.mockResolvedValue(true);
    getCronFrequencyMinutesMock.mockResolvedValue(5);
    expireOldJobsMock.mockResolvedValue({ success: true, expiredCount: 0 });

    const { initializeCronJob, stopCronJob } = await importCronModule();
    await initializeCronJob();

    const cronInstance = scheduleMock.mock.results[scheduleMock.mock.results.length - 1]?.value;
    expect(cronInstance).toBeDefined();
    expect(cronInstance.stop).toBeDefined();

    stopCronJob();

    expect(cronInstance.stop).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Cron job stopped')
    );
  });

  test('stopCronJob does nothing when no job running', async () => {
    const { stopCronJob } = await importCronModule();

    expect(() => stopCronJob()).not.toThrow();
  });

  test('startCronJob stops existing job when re-initializing', async () => {
    scheduleMock.mockClear();
    isCronEnabledMock.mockResolvedValue(true);
    getCronFrequencyMinutesMock.mockResolvedValue(5);
    expireOldJobsMock.mockResolvedValue({ success: true, expiredCount: 0 });

    const { startCronJob } = await importCronModule();
    await startCronJob();
    expect(scheduleMock).toHaveBeenCalledTimes(1);

    const firstInstance = scheduleMock.mock.results[0]?.value;
    await startCronJob();

    expect(firstInstance.stop).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Stopped existing cron job to update schedule')
    );
    expect(scheduleMock).toHaveBeenCalledTimes(2);
  });

  test('cron callback logs error when expireOldJobs throws', async () => {
    isCronEnabledMock.mockResolvedValue(true);
    getCronFrequencyMinutesMock.mockResolvedValue(10);
    expireOldJobsMock.mockRejectedValue(new Error('network error'));

    let callback;
    const { initializeCronJob } = await importCronModule();
    scheduleMock.mockImplementation((expr, cb) => {
      callback = cb;
      return { stop: jest.fn() };
    });

    await initializeCronJob();

    expect(typeof callback).toBe('function');
    await callback();

    expect(loggerErrorMock).toHaveBeenCalledWith(
      expect.stringContaining('[expire-slow-reports] Cron job execution failed'),
      expect.objectContaining({
        error: 'network error',
        stack: expect.any(String),
      })
    );
  });
});
