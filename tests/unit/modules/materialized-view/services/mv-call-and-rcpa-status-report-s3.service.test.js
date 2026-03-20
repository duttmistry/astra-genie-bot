/**
 * Unit tests for mv-call-and-rcpa-status-report-s3.service.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report-s3.service.js';

describe('mv-call-and-rcpa-status-report-s3.service', () => {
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

  describe('createCallAndRcpaStatusReportS3MV', () => {
    test('creates S3 MV, updates sync date, invalidates cache, returns success with record count', async () => {
      const { createCallAndRcpaStatusReportS3MV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 100 }]]);

      const result = await createCallAndRcpaStatusReportS3MV();

      expect(queryMock).toHaveBeenCalledTimes(2);
      expect(queryMock.mock.calls[0][0]).toContain('mv_call_and_rcpa_status_report');
      expect(queryMock.mock.calls[0][0]).toContain('call_and_rcpa_status_report_s3');
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_call_and_rcpa_status_report/);
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
        'call_and_rcpa_status_report_s3',
        'call_and_rcpa_report'
      );
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('call_and_rcpa_report');
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'Call and RCPA Status Report S3 materialized view created successfully, records: 100'
        )
      );
      expect(result).toEqual({
        success: true,
        message: 'Call and RCPA Status Report S3 materialized view created successfully',
        recordCount: 100,
      });
    });

    test('on sequelize error returns failure and logs error', async () => {
      const { createCallAndRcpaStatusReportS3MV } = await importService();
      const err = new Error('DB failed');
      queryMock.mockRejectedValueOnce(err);

      const result = await createCallAndRcpaStatusReportS3MV();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ Failed to create Call and RCPA Status Report S3 materialized view',
        err
      );
      expect(result).toEqual({
        success: false,
        message: 'Call and RCPA Status Report S3 materialized view creation failed',
        recordCount: 0,
        error: 'DB failed',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });
  });
});
