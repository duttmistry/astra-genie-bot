import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report.service.js';

describe('mv-call-and-rcpa-status-report.service', () => {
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

  describe('createCallAndRcpaStatusReportMV', () => {
    test('creates MV, updates sync date, invalidates cache, and returns success with record count', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 42 }]]);

      const result = await createCallAndRcpaStatusReportMV();

      expect(queryMock).toHaveBeenCalledTimes(2);
      expect(queryMock.mock.calls[0][0]).toContain('mv_call_and_rcpa_status_report');
      expect(queryMock.mock.calls[0][0]).toContain('call_and_rcpa_status_report');
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_call_and_rcpa_status_report/);
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
        'call_and_rcpa_status_report',
        'call_and_rcpa_report'
      );
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('call_and_rcpa_report');
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'Call and RCPA Status Report materialized view created successfully, records: 42'
        )
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Call and RCPA Status Report materialized view created successfully, records: 42'
        )
      );
      expect(result).toEqual({
        success: true,
        message: 'Call and RCPA Status Report materialized view created successfully',
        recordCount: 42,
      });
    });

    test('CREATE MV SQL includes EMP_POSITION and RSM columns (emp_code, emp_name, alignment_id, alignment_name)', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 0 }]]);

      await createCallAndRcpaStatusReportMV();

      const createSql = queryMock.mock.calls[0][0];
      expect(createSql).toContain('"EMP_POSITION" AS emp_position');
      expect(createSql).toContain('"RSM_EMP_CODE" AS rsm_emp_code');
      expect(createSql).toContain('"RSM_EMP_NAME" AS rsm_emp_name');
      expect(createSql).toContain('"RSM_ALIGNMENT_ID" AS rsm_alignment_id');
      expect(createSql).toContain('"RSM_ALIGNMENT_NAME" AS rsm_alignment_name');
    });

    test('on sequelize error returns failure and logs error', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      const err = new Error('DB connection failed');
      queryMock.mockRejectedValueOnce(err);

      const result = await createCallAndRcpaStatusReportMV();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ Failed to create Call and RCPA Status Report materialized view',
        err
      );
      expect(loggerMock.error).toHaveBeenCalledWith(
        'Failed to create Call and RCPA Status Report materialized view',
        { error: err.message, stack: err.stack }
      );
      expect(result).toEqual({
        success: false,
        message: 'Call and RCPA Status Report materialized view creation failed',
        recordCount: 0,
        error: 'DB connection failed',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });

    test('when second query (COUNT) fails, returns failure and does not call updateLastGbqSyncDate or invalidateCache', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      const countErr = new Error('COUNT query failed');
      queryMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(countErr);

      const result = await createCallAndRcpaStatusReportMV();

      expect(result).toEqual({
        success: false,
        message: 'Call and RCPA Status Report materialized view creation failed',
        recordCount: 0,
        error: 'COUNT query failed',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
      expect(loggerMock.error).toHaveBeenCalledWith(
        'Failed to create Call and RCPA Status Report materialized view',
        expect.objectContaining({ error: 'COUNT query failed' })
      );
    });

    test('when updateLastGbqSyncDate rejects, returns failure and does not call invalidateCacheForReportKey', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 10 }]]);
      updateLastGbqSyncDateMock.mockRejectedValueOnce(new Error('Sync date update failed'));

      const result = await createCallAndRcpaStatusReportMV();

      expect(result).toEqual({
        success: false,
        message: 'Call and RCPA Status Report materialized view creation failed',
        recordCount: 0,
        error: 'Sync date update failed',
      });
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
        'call_and_rcpa_status_report',
        'call_and_rcpa_report'
      );
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });

    test('when invalidateCacheForReportKey rejects, returns failure', async () => {
      const { createCallAndRcpaStatusReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 5 }]]);
      updateLastGbqSyncDateMock.mockResolvedValue(undefined);
      invalidateCacheForReportKeyMock.mockRejectedValueOnce(new Error('Cache invalidate failed'));

      const result = await createCallAndRcpaStatusReportMV();

      expect(result).toEqual({
        success: false,
        message: 'Call and RCPA Status Report materialized view creation failed',
        recordCount: 0,
        error: 'Cache invalidate failed',
      });
      expect(updateLastGbqSyncDateMock).toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('call_and_rcpa_report');
    });
  });
});
