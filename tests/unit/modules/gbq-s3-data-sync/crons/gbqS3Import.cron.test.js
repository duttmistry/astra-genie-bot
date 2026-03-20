import { jest } from '@jest/globals';

const MODULE_PATH = '../../../../../src/modules/gbq-s3-data-sync/crons/gbqS3Import.cron.js';

describe('gbqS3Import.cron', () => {
  let scheduleMock;
  let triggerSyncJobMock;
  let consoleLogSpy;
  let consoleErrorSpy;

  const importModule = async () => {
    jest.resetModules();
    scheduleMock = scheduleMock || jest.fn();
    triggerSyncJobMock = triggerSyncJobMock || jest.fn();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    jest.unstable_mockModule('node-cron', () => ({
      default: { schedule: scheduleMock },
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/gbq-s3-data-sync/services/dataSyncTrigger.service.js',
      () => ({
        triggerSyncJob: triggerSyncJobMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: { GBQ_S3_IMPORT_SCHEDULE: '*/5 * * * *' },
    }));

    await import(MODULE_PATH);
  };

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
  });

  test('schedules cron with env fallback and runs triggerSyncJob', async () => {
    let scheduledFn;
    scheduleMock = jest.fn((expr, fn) => {
      scheduledFn = fn;
      return {};
    });
    triggerSyncJobMock = jest.fn();
    delete process.env.GBQ_S3_IMPORT_SCHEDULE;
    await importModule();

    expect(scheduleMock).toHaveBeenCalledWith(
      '*/5 * * * *',
      expect.any(Function),
      { timezone: 'Asia/Kolkata' }
    );

    scheduledFn();

    expect(consoleLogSpy).toHaveBeenCalledWith('Import Data From S3 CRON Started');
    expect(triggerSyncJobMock).toHaveBeenCalledTimes(1);
    expect(consoleLogSpy).toHaveBeenCalledWith('Import Data From S3 CRON Ended');
  });

  test('uses process env schedule and logs caught errors', async () => {
    let scheduledFn;
    scheduleMock = jest.fn((expr, fn) => {
      scheduledFn = fn;
      return {};
    });
    triggerSyncJobMock = jest.fn();
    process.env.GBQ_S3_IMPORT_SCHEDULE = '*/9 * * * *';
    triggerSyncJobMock.mockImplementation(() => {
      throw new Error('boom');
    });
    await importModule();
    scheduledFn();

    expect(scheduleMock).toHaveBeenCalledWith(
      '*/9 * * * *',
      expect.any(Function),
      { timezone: 'Asia/Kolkata' }
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'An error occured while executing Import Data From S3 CRON'
    );
  });
});
