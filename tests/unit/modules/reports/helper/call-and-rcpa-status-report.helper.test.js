import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/reports/helper/call-and-rcpa-status-report.helper.js';

describe('call-and-rcpa-status-report.helper', () => {
  const queryMock = jest.fn();
  const executeReportWithQueueMock = jest.fn();

  const importModule = async () => {
    jest.resetModules();
    queryMock.mockReset();
    executeReportWithQueueMock.mockReset();

    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: {
        sequelize: {
          query: queryMock,
        },
        Sequelize: {
          QueryTypes: { SELECT: 'SELECT' },
        },
      },
    }));

    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: {
        info: jest.fn(),
        error: jest.fn(),
      },
    }));

    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: { DB_SCHEMA: 'test_schema' },
    }));

    jest.unstable_mockModule('../../../../../src/utils/astra-report.util.js', () => ({
      BUILD_TIME_KEY_MONTH_FILTER: jest
        .fn()
        .mockReturnValue({ time_key: { [Symbol('between')]: ['2025-01-01', '2025-01-31'] } }),
      isMonthFilterActive: jest.fn().mockReturnValue(true),
    }));

    jest.unstable_mockModule(
      '../../../../../src/modules/reports/core/report-handler.base.js',
      () => ({
        executeReportWithQueue: executeReportWithQueueMock,
      })
    );

    const mod = await import(MODULE_PATH);
    return mod;
  };

  test('fetchCallAndRcpaStatusRows returns [] when non-admin and no tmPositionCodes', async () => {
    const { fetchCallAndRcpaStatusRows } = await importModule();

    const result = await fetchCallAndRcpaStatusRows('user@test.com', {}, 'PSR', {
      tmPositionCodes: [],
    });

    expect(result).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
  });

  test('fetchCallAndRcpaStatusRows builds query with hierarchy and month filter', async () => {
    const { fetchCallAndRcpaStatusRows } = await importModule();

    queryMock.mockResolvedValueOnce([{ row: 1 }]);

    const result = await fetchCallAndRcpaStatusRows(
      'user@test.com',
      { month: 'current_month' },
      'PSR',
      { tmPositionCodes: [1, 2, 3] }
    );

    expect(result).toEqual([{ row: 1 }]);
    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, options] = queryMock.mock.calls[0];
    expect(sql).toContain('FROM test_schema.mv_call_and_rcpa_status_report');
    expect(sql).toContain('emp_position_cd IN (:tmPositionCodes)');
    expect(options.replacements.tmPositionCodes).toEqual(['1', '2', '3']);
    expect(options.type).toBe('SELECT');
  });

  test('getCallAndRcpaStatusReport delegates to executeReportWithQueue', async () => {
    const { getCallAndRcpaStatusReport } = await importModule();

    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    const context = { role: 'PSR', hierarchy: {}, isAdmin: false };
    const res = await getCallAndRcpaStatusReport('user@test.com', { foo: 'bar' }, context);

    expect(executeReportWithQueueMock).toHaveBeenCalledTimes(1);
    const arg = executeReportWithQueueMock.mock.calls[0][0];
    expect(arg).toMatchObject({
      email: 'user@test.com',
      filters: { foo: 'bar' },
      reportKey: 'call_and_rcpa_report',
    });
    expect(res).toEqual({ ok: true });
  });
});
