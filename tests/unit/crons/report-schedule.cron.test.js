import { jest } from '@jest/globals';

const CRON_PATH = '../../../src/modules/cron-jobs/crons/report-schedule.cron.js';

describe('report-schedule.cron', () => {
  const scheduleMock = jest.fn();
  const processDueSchedulesMock = jest.fn();
  let loggerInfoMock;
  let loggerErrorMock;

  let getSiteSettingsMock;

  const importCronModule = async () => {
    jest.resetModules();

    getSiteSettingsMock = jest.fn().mockResolvedValue({ report_schedule_cron_enabled: '1' });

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

    jest.unstable_mockModule(
      '../../../src/modules/schedule/services/schedule.service.js',
      () => ({
        processDueSchedules: processDueSchedulesMock,
      })
    );

    jest.unstable_mockModule('../../../src/modules/reports/services/site-settings.service.js', () => ({
      getSiteSettings: getSiteSettingsMock,
    }));

    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        error: loggerErrorMock,
        warn: jest.fn(),
      },
    }));

    const mod = await import(CRON_PATH);
    return { ...mod, cronJobInstance };
  };

  test('schedules cron every minute and calls processDueSchedules', async () => {
    processDueSchedulesMock.mockResolvedValue({ processed: 3 });

    let callback;
    scheduleMock.mockImplementationOnce((expr, cb) => {
      callback = cb;
      return { stop: jest.fn() };
    });

    const { initializeCronJob } = await importCronModule();
    await initializeCronJob();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    const [expression] = scheduleMock.mock.calls[0];
    expect(expression).toBe('*/1 * * * *');

    // execute the callback to ensure it invokes processing
    await callback();
    expect(processDueSchedulesMock).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(expect.stringContaining('Cron job completed'),
      expect.any(Object));
  });

  test('getCronJobStatus reports running state', async () => {
    const { initializeCronJob, getCronJobStatus } = await importCronModule();
    await initializeCronJob();
    const status = getCronJobStatus();
    expect(status.isRunning).toBe(true);
    expect(status.jobName).toBe('process-report-schedules');
  });
});
