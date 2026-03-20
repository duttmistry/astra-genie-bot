import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-daily-call-detail-report.service.js';

describe('mv-daily-call-detail-report.service', () => {
  let queryMock;
  let envMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;
  let consoleLogSpy;
  let consoleErrorSpy;

  const importService = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    envMock = { DB_SCHEMA: 'gg_india_sfe' };
    loggerMock = { info: jest.fn(), error: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    jest.unstable_mockModule('../../../../../src/config/database.js', () => ({
      sequelize: { query: queryMock },
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: envMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/utils/mv-common.util.js',
      () => ({
        updateLastGbqSyncDate: updateLastGbqSyncDateMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/services/request-cache.service.js', () => ({
      invalidateCacheForReportKey: invalidateCacheForReportKeyMock,
    }));

    return import(SERVICE_PATH);
  };

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
  });

  describe('createDailyCallDetailReportMV', () => {
    test('creates MV, updates sync date, invalidates cache, and returns success with record count', async () => {
      const { createDailyCallDetailReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 100 }]]);

      const result = await createDailyCallDetailReportMV();

      expect(queryMock).toHaveBeenCalledTimes(2);
      expect(queryMock.mock.calls[0][0]).toContain('mv_daily_call_detail_report');
      expect(queryMock.mock.calls[0][0]).toContain('daily_call_detail_report');
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_daily_call_detail_report/);
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
        'daily_call_detail_report',
        'daily_call_report'
      );
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('daily_call_report');
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'Daily Call Detail Report materialized view created successfully, records: 100'
        )
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Daily Call Detail Report materialized view created successfully, records: 100'
        )
      );
      expect(result).toEqual({
        success: true,
        message: 'Daily Call Detail Report materialized view created successfully',
        recordCount: 100,
      });
    });

    test('on sequelize error returns failure and logs error', async () => {
      const { createDailyCallDetailReportMV } = await importService();
      const err = new Error('Table not found');
      queryMock.mockRejectedValueOnce(err);

      const result = await createDailyCallDetailReportMV();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ Failed to create Daily Call Detail Report materialized view',
        err
      );
      expect(loggerMock.error).toHaveBeenCalledWith(
        'Failed to create Daily Call Detail Report materialized view',
        { error: err.message, stack: err.stack }
      );
      expect(result).toEqual({
        success: false,
        message: 'Daily Call Detail Report materialized view creation failed',
        recordCount: 0,
        error: 'Table not found',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });
  });
});
