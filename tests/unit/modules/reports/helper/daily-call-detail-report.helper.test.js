import { jest } from '@jest/globals';

const MODULE_PATH = '../../../../../src/modules/reports/helper/daily-call-detail-report.helper.js';

describe('daily-call-detail-report.helper', () => {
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
        .mockReturnValue({ time_key: { [Symbol('between')]: ['2025-02-01', '2025-02-28'] } }),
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

  test('fetchDailyCallDetailRows returns [] when non-admin and no tmPositionCodes', async () => {
    const { fetchDailyCallDetailRows } = await importModule();

    const result = await fetchDailyCallDetailRows('user@test.com', {}, 'PSR', {
      tmPositionCodes: [],
    });

    expect(result).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
  });

  test('fetchDailyCallDetailRows builds query with hierarchy and month filter', async () => {
    const { fetchDailyCallDetailRows } = await importModule();

    queryMock.mockResolvedValueOnce([{ row: 1 }]);

    const result = await fetchDailyCallDetailRows(
      'user@test.com',
      { month: 'current_month' },
      'PSR',
      { tmPositionCodes: [10, 20] }
    );

    expect(result).toEqual([{ row: 1 }]);
    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, options] = queryMock.mock.calls[0];
    expect(sql).toContain('FROM test_schema.mv_daily_call_detail_report');
    expect(sql).toContain('emp_position_code IN (:tmPositionCodes)');
    expect(options.replacements.tmPositionCodes).toEqual(['10', '20']);
    expect(options.type).toBe('SELECT');
  });

  test('getDailyCallDetailReport delegates to executeReportWithQueue', async () => {
    const { getDailyCallDetailReport } = await importModule();

    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    const res = await getDailyCallDetailReport('user@test.com', { x: 1 }, { role: 'PSR' });

    expect(executeReportWithQueueMock).toHaveBeenCalledTimes(1);
    const arg = executeReportWithQueueMock.mock.calls[0][0];
    expect(arg).toMatchObject({
      email: 'user@test.com',
      filters: { x: 1 },
      reportKey: 'daily_call_report',
    });
    expect(res).toEqual({ ok: true });
  });
});

describe('mergeDailyCallDetailRows', () => {
  const queryMock = jest.fn();
  const executeReportWithQueueMock = jest.fn();

  const importModule = async () => {
    jest.resetModules();
    queryMock.mockReset();
    executeReportWithQueueMock.mockReset();

    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: {
        sequelize: { query: queryMock },
        Sequelize: { QueryTypes: { SELECT: 'SELECT' } },
      },
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), error: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: { DB_SCHEMA: 'test_schema' },
    }));
    jest.unstable_mockModule('../../../../../src/utils/astra-report.util.js', () => ({
      BUILD_TIME_KEY_MONTH_FILTER: jest.fn().mockReturnValue({}),
      isMonthFilterActive: jest.fn().mockReturnValue(false),
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/reports/core/report-handler.base.js',
      () => ({ executeReportWithQueue: executeReportWithQueueMock })
    );

    return import(MODULE_PATH);
  };

  test('returns empty or passthrough when rows is null or undefined', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    // null is not an array, so implementation returns rows as-is (null)
    expect(mergeDailyCallDetailRows(null)).toBeNull();
    // undefined uses default [], so returns []
    expect(mergeDailyCallDetailRows(undefined)).toEqual([]);
  });

  test('returns empty array when rows is []', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    expect(mergeDailyCallDetailRows([])).toEqual([]);
  });

  test('returns same single row (lowercase keys) when one row', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: 'D1',
        employee_name: 'John',
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      time_key: '2025-01-15',
      emp_position_code: 'P1',
      drl_customer_oce_id: 'C1',
      cegedim_event_id: 'E1',
      division_code: 'D1',
      employee_name: 'John',
    });
  });

  test('merges two rows with same key: same value in other column keeps single value', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: 'D1',
        employee_name: 'John',
      },
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: 'D1',
        employee_name: 'John',
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].employee_name).toBe('John');
    expect(result[0].division_code).toBe('D1');
  });

  test('merges two rows with same key: different values in other column joined with comma', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        customer_type: 'TypeA',
        employee_name: 'John',
      },
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        customer_type: 'TypeB',
        employee_name: 'Jane',
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].time_key).toBe('2025-01-15');
    expect(result[0].emp_position_code).toBe('P1');
    expect(result[0].customer_type).toBe('TypeA,TypeB');
    // Merged values are sorted ASC: Jane,John
    expect(result[0].employee_name).toBe('Jane,John');
  });

  test('merges rows with same key: null/empty in one row uses first or non-empty', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: 'D1',
      },
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: null,
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].division_code).toBe('D1');
  });

  test('keeps two separate rows when key differs', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        employee_name: 'John',
      },
      {
        time_key: '2025-01-16',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        employee_name: 'Jane',
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(2);
    expect(result[0].employee_name).toBe('John');
    expect(result[1].employee_name).toBe('Jane');
  });

  test('supports UPPERCASE keys from MV', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      {
        TIME_KEY: '2025-01-15',
        EMP_POSITION_CODE: 'P1',
        DRL_CUSTOMER_OCE_ID: 'C1',
        CEGEDIM_EVENT_ID: 'E1',
        DIVISION_CODE: 'D1',
      },
      {
        TIME_KEY: '2025-01-15',
        EMP_POSITION_CODE: 'P1',
        DRL_CUSTOMER_OCE_ID: 'C1',
        CEGEDIM_EVENT_ID: 'E1',
        DIVISION_CODE: 'D2',
      },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].time_key).toBe('2025-01-15');
    expect(result[0].emp_position_code).toBe('P1');
    expect(result[0].division_code).toBe('D1,D2');
  });

  test('multiple groups: two groups of two rows each yields two merged rows', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', x: 'a' },
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', x: 'b' },
      { time_key: 'T2', emp_position_code: 'P2', drl_customer_oce_id: 'C2', cegedim_event_id: 'E2', x: 'c' },
      { time_key: 'T2', emp_position_code: 'P2', drl_customer_oce_id: 'C2', cegedim_event_id: 'E2', x: 'c' },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(2);
    expect(result[0].time_key).toBe('T1');
    expect(result[0].x).toBe('a,b');
    expect(result[1].time_key).toBe('T2');
    expect(result[1].x).toBe('c');
  });

  test('deduplicates same value when merging (no duplicate in comma list)', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    const rows = [
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', tag: 'X' },
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', tag: 'X' },
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', tag: 'Y' },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].tag).toBe('X,Y');
  });

  test('merged comma-separated values are in ASC order', async () => {
    const { mergeDailyCallDetailRows } = await importModule();
    // Values in reverse / mixed order; merged result should be sorted ASC
    const rows = [
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', col: 'Z' },
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', col: 'A' },
      { time_key: 'T1', emp_position_code: 'P1', drl_customer_oce_id: 'C1', cegedim_event_id: 'E1', col: 'M' },
    ];
    const result = mergeDailyCallDetailRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].col).toBe('A,M,Z');
  });
});
