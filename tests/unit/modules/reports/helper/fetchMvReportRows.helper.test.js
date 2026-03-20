import { jest } from '@jest/globals';

const HELPER_PATH = '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js';

describe('fetchMvReportRows.helper', () => {
  const queryMock = jest.fn();
  const loggerInfoMock = jest.fn();
  const loggerErrorMock = jest.fn();
  const opBetweenSymbol = Symbol('between');

  const importHelper = async (overrides = {}) => {
    jest.resetModules();
    queryMock.mockReset();
    loggerInfoMock.mockReset();
    loggerErrorMock.mockReset();

    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: {
        sequelize: {
          query: queryMock,
          QueryTypes: { SELECT: 'SELECT' },
        },
        Sequelize: { QueryTypes: { SELECT: 'SELECT' } },
      },
    }));

    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, error: loggerErrorMock },
    }));

    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: { DB_SCHEMA: overrides.DB_SCHEMA || 'test_schema' },
    }));

    jest.unstable_mockModule('../../../../../src/utils/astra-report.util.js', () => ({
      BUILD_TIME_KEY_MONTH_FILTER: jest.fn().mockReturnValue(
        overrides.monthClause ?? { time_key: { [opBetweenSymbol]: ['2025-01-01', '2025-01-31'] } }
      ),
      isMonthFilterActive: jest.fn().mockReturnValue(overrides.isMonthFilterActive ?? true),
    }));

    return import(HELPER_PATH);
  };

  const options = {
    tableName: 'mv_test_report',
    positionColumn: 'emp_position_code',
    reportName: 'Test Report',
    filterColumns: { tm: 'emp_position_code' },
    divisionCodeColumn: 'division_code',
    divisionNameColumn: 'emp_division',
    clusterColumn: 'vertical',
  };

  describe('fetchMvReportRows', () => {
    it('returns [] when non-admin and no tmPositionCodes', async () => {
      const { fetchMvReportRows } = await importHelper();

      const result = await fetchMvReportRows('u@t.com', {}, 'PSR', { tmPositionCodes: [] }, options);

      expect(result).toEqual([]);
      expect(queryMock).not.toHaveBeenCalled();
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Test Report: No tmPositionCodes in hierarchy, returning 0 rows'
      );
    });

    it('returns [] when non-admin tm filter intersection is empty', async () => {
      const { fetchMvReportRows } = await importHelper();

      const result = await fetchMvReportRows(
        'u@t.com',
        { tm: ['999'] },
        'PSR',
        { tmPositionCodes: ['10', '20'] },
        options
      );

      expect(result).toEqual([]);
      expect(queryMock).not.toHaveBeenCalled();
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Test Report: No matching TM filters after intersection, returning 0 rows'
      );
    });

    it('runs query with tmPositionCodes for non-admin with hierarchy', async () => {
      const { fetchMvReportRows } = await importHelper();

      queryMock.mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);

      const result = await fetchMvReportRows(
        'u@t.com',
        {},
        'PSR',
        { tmPositionCodes: ['10', '20'] },
        options
      );

      expect(result).toHaveLength(2);
      expect(queryMock).toHaveBeenCalledTimes(1);
      const [sql, opts] = queryMock.mock.calls[0];
      expect(sql).toContain('test_schema.mv_test_report');
      expect(sql).toContain('emp_position_code IN (:tmPositionCodes)');
      expect(opts.replacements.tmPositionCodes).toEqual(['10', '20']);
      expect(loggerInfoMock).toHaveBeenCalledWith('Test Report: Retrieved 2 records');
    });

    it('runs query for ADMIN with tm filter', async () => {
      const { fetchMvReportRows } = await importHelper();

      queryMock.mockResolvedValueOnce([{ id: 1 }]);

      const result = await fetchMvReportRows(
        'u@t.com',
        { tm: ['P1', 'P2'] },
        'ADMIN',
        {},
        options
      );

      expect(result).toHaveLength(1);
      expect(queryMock).toHaveBeenCalledWith(
        expect.stringContaining('emp_position_code IN (:tmFilterValues)'),
        expect.objectContaining({ replacements: expect.objectContaining({ tmFilterValues: ['P1', 'P2'] }) })
      );
    });

    it('includes division and cluster in where when provided', async () => {
      const { fetchMvReportRows } = await importHelper();

      queryMock.mockResolvedValueOnce([]);

      await fetchMvReportRows(
        'u@t.com',
        { division: ['D1'], cluster: ['C1'] },
        'ADMIN',
        {},
        options
      );

      const [sql, opts] = queryMock.mock.calls[0];
      expect(sql).toMatch(/division_code|emp_division/);
      expect(sql).toContain('vertical');
      expect(opts.replacements.division_vals_1).toEqual(['d1']);
      expect(opts.replacements.cluster_vals).toEqual(['c1']);
    });

    it('includes time_key BETWEEN when month filter active', async () => {
      const { fetchMvReportRows } = await importHelper();

      queryMock.mockResolvedValueOnce([]);

      await fetchMvReportRows(
        'u@t.com',
        { month: 'current_month' },
        'ADMIN',
        {},
        options
      );

      const [sql, opts] = queryMock.mock.calls[0];
      expect(sql).toContain('time_key BETWEEN :time_key_start AND :time_key_end');
      expect(opts.replacements.time_key_start).toBeDefined();
      expect(opts.replacements.time_key_end).toBeDefined();
    });

    it('throws and logs when query fails', async () => {
      const { fetchMvReportRows } = await importHelper();

      queryMock.mockRejectedValueOnce(new Error('DB connection failed'));

      await expect(
        fetchMvReportRows('u@t.com', {}, 'ADMIN', {}, options)
      ).rejects.toThrow('Failed to fetch Test Report: DB connection failed');

      expect(loggerErrorMock).toHaveBeenCalledWith('Error fetching Test Report', {
        error: 'DB connection failed',
        stack: expect.any(String),
      });
    });

    it('uses env.DB_SCHEMA when set', async () => {
      const { fetchMvReportRows } = await importHelper({ DB_SCHEMA: 'custom_schema' });

      queryMock.mockResolvedValueOnce([]);

      await fetchMvReportRows('u@t.com', {}, 'ADMIN', {}, options);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('custom_schema.mv_test_report');
    });
  });

  describe('fetchMvReportRowCount', () => {
    it('returns 0 when empty (non-admin no tmPositionCodes)', async () => {
      const { fetchMvReportRowCount } = await importHelper();

      const result = await fetchMvReportRowCount(
        'u@t.com',
        {},
        'PSR',
        { tmPositionCodes: [] },
        options
      );

      expect(result).toBe(0);
      expect(queryMock).not.toHaveBeenCalled();
    });

    it('runs count query and returns count', async () => {
      const { fetchMvReportRowCount } = await importHelper();

      queryMock.mockResolvedValueOnce([{ count: 42 }]);

      const result = await fetchMvReportRowCount(
        'u@t.com',
        {},
        'PSR',
        { tmPositionCodes: ['10'] },
        options
      );

      expect(result).toBe(42);
      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('COUNT(*)::int AS count');
      expect(sql).toContain('mv_test_report');
      expect(loggerInfoMock).toHaveBeenCalledWith('Test Report: Record count is 42');
    });

    it('returns 0 when count result is null/undefined', async () => {
      const { fetchMvReportRowCount } = await importHelper();

      queryMock.mockResolvedValueOnce([{ count: null }]);

      const result = await fetchMvReportRowCount(
        'u@t.com',
        {},
        'PSR',
        { tmPositionCodes: ['10'] },
        options
      );

      expect(result).toBe(0);
    });

    it('throws and logs when count query fails', async () => {
      const { fetchMvReportRowCount } = await importHelper();

      queryMock.mockRejectedValueOnce(new Error('Timeout'));

      await expect(
        fetchMvReportRowCount('u@t.com', {}, 'PSR', { tmPositionCodes: ['10'] }, options)
      ).rejects.toThrow('Failed to fetch Test Report record count: Timeout');

      expect(loggerErrorMock).toHaveBeenCalledWith('Error fetching Test Report record count', {
        error: 'Timeout',
        stack: expect.any(String),
      });
    });
  });
});
