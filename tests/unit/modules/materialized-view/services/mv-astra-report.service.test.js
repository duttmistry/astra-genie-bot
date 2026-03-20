import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-astra-report.service.js';

describe('mv-astra-report.service', () => {
  let queryMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;
  let getExcludedDivisionCodesMock;
  let consoleLogSpy;
  let consoleErrorSpy;
  let consoleWarnSpy;

  const importService = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    loggerMock = { info: jest.fn(), error: jest.fn(), warn: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);
    getExcludedDivisionCodesMock = jest.fn().mockResolvedValue(['7786', '77', '86']);
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    jest.unstable_mockModule('../../../../../src/config/database.js', () => {
      const sequelize = {
        query: queryMock,
        QueryTypes: { SELECT: 'SELECT' },
      };
      return { sequelize, default: {} };
    });
    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: { sequelize: { query: queryMock } },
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
    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/utils/astra-report-excluded-divisions.util.js',
      () => ({
        getExcludedDivisionCodes: getExcludedDivisionCodesMock,
        ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY: 'astra_report_excluded_division_codes',
        DEFAULT_EXCLUDED_DIVISION_CODES: ['7786', '77', '86'],
      })
    );

    return import(SERVICE_PATH);
  };

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
    consoleWarnSpy?.mockRestore();
  });

  describe('createKpiColumnsMaterializedView', () => {
    test('creates KPI columns MV and returns success with record count', async () => {
      const { createKpiColumnsMaterializedView } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 42 }]]);

      const result = await createKpiColumnsMaterializedView();

      expect(queryMock).toHaveBeenCalledTimes(2);
      expect(queryMock.mock.calls[0][0]).toContain('mv_astra_report_kpis');
      expect(queryMock.mock.calls[0][0]).toContain('DROP MATERIALIZED VIEW');
      expect(queryMock.mock.calls[0][0]).toContain('sfe_business_kpi');
      expect(queryMock.mock.calls[0][0]).toContain("ar.division_code NOT IN ('7786','77','86')");
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_astra_report_kpis/);
      expect(result).toEqual({
        success: true,
        message: 'KPI columns materialized view created successfully',
        recordCount: 42,
      });
    });

    test('on sequelize error throws', async () => {
      const { createKpiColumnsMaterializedView } = await importService();
      const err = new Error('DB error');
      queryMock.mockRejectedValueOnce(err);

      await expect(createKpiColumnsMaterializedView()).rejects.toThrow(
        'Failed to create KPI columns materialized view'
      );
    });
  });

  describe('getKpiColumnsFromAstraReport', () => {
    test('returns KPI columns for role and uses division_code filter', async () => {
      const { getKpiColumnsFromAstraReport } = await importService();
      const rows = [
        {
          sfe_business_kpi: 'Sales',
          tech_kpi_name: 'sales_kpi',
          kpi_order: 1,
          kpi_category: 'Revenue',
          kpi_category_order: 1,
          role: 'PSR',
          kpi_format: 'number',
        },
      ];
      queryMock.mockResolvedValue(rows);

      const result = await getKpiColumnsFromAstraReport('PSR');

      expect(queryMock).toHaveBeenCalledWith(
        expect.stringContaining('role = :role'),
        expect.objectContaining({
          replacements: { role: 'PSR' },
          type: expect.anything(),
        })
      );
      expect(queryMock.mock.calls[0][0]).toContain('division_code NOT IN');
      expect(result).toEqual(rows);
    });

    test('on error throws with role in message', async () => {
      const { getKpiColumnsFromAstraReport } = await importService();
      queryMock.mockRejectedValueOnce(new Error('Connection failed'));

      await expect(getKpiColumnsFromAstraReport('ASM')).rejects.toThrow(
        'Failed to fetch KPI columns for role: ASM'
      );
    });
  });

  describe('createAstraReportMVQuery', () => {
    test('returns failure when role is missing', async () => {
      const { createAstraReportMVQuery } = await importService();

      const result = await createAstraReportMVQuery(null, [
        { tech_kpi_name: 'x', sfe_business_kpi: 'X' },
      ]);

      expect(result).toEqual({
        success: false,
        message: 'Role is required to create Astra Report materialized view',
        recordCount: 0,
      });
      expect(queryMock).not.toHaveBeenCalled();
    });

    test('returns failure when kpiColumns is empty', async () => {
      const { createAstraReportMVQuery } = await importService();

      const result = await createAstraReportMVQuery('PSR', []);

      expect(result).toEqual({
        success: false,
        message: 'No KPI columns found for role: PSR',
        recordCount: 0,
      });
      expect(queryMock).not.toHaveBeenCalled();
    });

    test('returns failure when kpiColumns is null/undefined', async () => {
      const { createAstraReportMVQuery } = await importService();

      const result = await createAstraReportMVQuery('PSR', null);

      expect(result.success).toBe(false);
      expect(result.message).toContain('No KPI columns found');
    });

    test('creates MV with static and dynamic KPI columns and returns success', async () => {
      const { createAstraReportMVQuery } = await importService();
      const kpiColumns = [
        { tech_kpi_name: 'sales_kpi', sfe_business_kpi: 'Sales' },
        { tech_kpi_name: 'volume_kpi', sfe_business_kpi: 'Volume' },
      ];
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 100 }]]);

      const result = await createAstraReportMVQuery('PSR', kpiColumns);

      expect(queryMock).toHaveBeenCalledTimes(2);
      const sql = queryMock.mock.calls[0][0];
      expect(sql).toContain('gg_india_sfe.mv_tm_astra_report');
      expect(sql).toContain('ar.time_key');
      expect(sql).toContain('tm_position_id');
      expect(sql).toContain("'PSR'");
      expect(sql).toContain('sfe_business_kpi');
      expect(sql).toContain('AS "sales_kpi"');
      expect(sql).toContain('AS "volume_kpi"');
      expect(sql).toContain("ar.role = 'PSR'");
      expect(sql).toContain("ar.division_code NOT IN ('7786','77','86')");
      expect(sql).toContain('GROUP BY');
      expect(result).toEqual({
        success: true,
        message: 'Materialized view created successfully for role: PSR',
        recordCount: 100,
      });
    });

    test('escapes single quotes in sfe_business_kpi in dynamic KPI SQL', async () => {
      const { createAstraReportMVQuery } = await importService();
      const kpiColumns = [{ tech_kpi_name: 'k', sfe_business_kpi: "O'Brien" }];
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 1 }]]);

      await createAstraReportMVQuery('RSM', kpiColumns);

      const sql = queryMock.mock.calls[0][0];
      expect(sql).toContain("O''Brien");
    });

    test('on sequelize error returns failure with error message', async () => {
      const { createAstraReportMVQuery } = await importService();
      const kpiColumns = [{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }];
      queryMock.mockRejectedValueOnce(new Error('Syntax error'));

      const result = await createAstraReportMVQuery('ASM', kpiColumns);

      expect(result).toEqual({
        success: false,
        message: 'Materialized view creation failed for role: ASM',
        recordCount: 0,
        error: 'Syntax error',
      });
    });
  });

  describe('getAstraReportDataRoleWise', () => {
    test('returns failure when role is missing', async () => {
      const { getAstraReportDataRoleWise } = await importService();

      const result = await getAstraReportDataRoleWise(null);

      expect(result).toEqual({
        success: false,
        message: 'Role is required to fetch Astra report data',
      });
      expect(queryMock).not.toHaveBeenCalled();
    });

    test('returns failure when no KPI columns found for role', async () => {
      const { getAstraReportDataRoleWise } = await importService();
      queryMock.mockResolvedValue([]);

      const result = await getAstraReportDataRoleWise('PSR');

      expect(result.success).toBe(false);
      expect(result.message).toContain('No KPI columns found for role: PSR');
      expect(result.recordCount).toBe(0);
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });

    test('fetches KPI columns, creates MV, updates sync date and invalidates cache on success', async () => {
      const { getAstraReportDataRoleWise } = await importService();
      const kpiRows = [{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }];
      queryMock
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 50 }]]);

      const result = await getAstraReportDataRoleWise('PSR');

      expect(queryMock).toHaveBeenCalled();
      expect(queryMock.mock.calls.length).toBeGreaterThanOrEqual(3); // getKpiColumns, DROP/CREATE MV, COUNT
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith('astra_report', 'astra_report');
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('astra_report');
      expect(result).toEqual({
        success: true,
        message: 'Astra report MV created for role: PSR',
        recordCount: 50,
      });
    });

    test('when MV creation fails returns failure (sync and cache are still called by implementation)', async () => {
      const { getAstraReportDataRoleWise } = await importService();
      const kpiRows = [{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }];
      queryMock
        .mockResolvedValueOnce(kpiRows)
        .mockRejectedValueOnce(new Error('MV creation failed'));

      const result = await getAstraReportDataRoleWise('ASM');

      expect(result.success).toBe(false);
      expect(result.message).toContain('ASM');
      // Implementation calls updateLastGbqSyncDate and invalidateCache before checking mvResult.success
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith('astra_report', 'astra_report');
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('astra_report');
    });
  });

  describe('refreshMaterializedViewsService', () => {
    test('refreshes all roles and returns message and roles summary', async () => {
      const { refreshMaterializedViewsService } = await importService();
      const kpiRows = [{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }];
      queryMock
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 10 }]])
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 20 }]])
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 30 }]]);

      const result = await refreshMaterializedViewsService();

      expect(result.message).toBe('All materialized views refreshed successfully');
      expect(result.roles).toHaveProperty('PSR');
      expect(result.roles).toHaveProperty('ASM');
      expect(result.roles).toHaveProperty('RSM');
      expect(result.roles.PSR.recordCount).toBe(10);
      expect(result.roles.ASM.recordCount).toBe(20);
      expect(result.roles.RSM.recordCount).toBe(30);
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('astra_report');
    });

    test('when calledFromCron logs per-role success', async () => {
      const { refreshMaterializedViewsService } = await importService();
      const kpiRows = [{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }];
      queryMock
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 5 }]])
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 5 }]])
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 5 }]]);

      await refreshMaterializedViewsService({ calledFromCron: true });

      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining('Role PSR:'),
        expect.any(Object)
      );
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining('Role ASM:'),
        expect.any(Object)
      );
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining('Role RSM:'),
        expect.any(Object)
      );
    });

    test('throws when one role fails and logs error when calledFromCron', async () => {
      const { refreshMaterializedViewsService } = await importService();
      const kpiRows = [{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }];
      queryMock
        .mockResolvedValueOnce(kpiRows)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([[{ count: 10 }]])
        .mockResolvedValueOnce([]); // ASM gets no KPI columns

      await expect(refreshMaterializedViewsService({ calledFromCron: true })).rejects.toThrow(
        'No KPI columns found for role: ASM'
      );
      expect(loggerMock.error).toHaveBeenCalledWith(
        expect.stringContaining('ASM'),
        expect.objectContaining({ role: 'ASM' })
      );
    });
  });

  describe('excluded division codes (site_settings)', () => {
    test('getExcludedDivisionCodes is called and returns default codes', async () => {
      const { getExcludedDivisionCodes } = await importService();
      const codes = await getExcludedDivisionCodes();
      expect(codes).toEqual(['7786', '77', '86']);
      expect(getExcludedDivisionCodesMock).toHaveBeenCalled();
    });

    test('getExcludedDivisionCodes returns custom codes when mock resolves to custom', async () => {
      const { getExcludedDivisionCodes } = await importService();
      getExcludedDivisionCodesMock.mockResolvedValueOnce(['99', '100', '101']);
      const codes = await getExcludedDivisionCodes();
      expect(codes).toEqual(['99', '100', '101']);
    });

    test('buildDivisionExclusionSql builds NOT IN clause with qualified column', async () => {
      const { buildDivisionExclusionSql } = await importService();
      expect(buildDivisionExclusionSql(['7786', '77'], 'ar.division_code')).toBe(
        " AND ar.division_code NOT IN ('7786','77')"
      );
    });

    test('buildDivisionExclusionSql uses division_code when qualifiedColumn omitted', async () => {
      const { buildDivisionExclusionSql } = await importService();
      expect(buildDivisionExclusionSql(['99', '100'])).toBe(
        " AND division_code NOT IN ('99','100')"
      );
    });

    test('buildDivisionExclusionSql returns AND 1=1 when codes empty', async () => {
      const { buildDivisionExclusionSql } = await importService();
      expect(buildDivisionExclusionSql([])).toBe(' AND 1=1');
    });

    test('createKpiColumnsMaterializedView uses custom excluded codes when util returns custom', async () => {
      const { createKpiColumnsMaterializedView } = await importService();
      getExcludedDivisionCodesMock.mockResolvedValueOnce(['99', '100']);
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 5 }]]);

      await createKpiColumnsMaterializedView();

      const sql = queryMock.mock.calls[0][0];
      expect(sql).toContain("ar.division_code NOT IN ('99','100')");
    });

    test('getKpiColumnsFromAstraReport uses custom excluded codes in query', async () => {
      const { getKpiColumnsFromAstraReport } = await importService();
      getExcludedDivisionCodesMock.mockResolvedValueOnce(['11', '22']);
      queryMock.mockResolvedValue([{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }]);

      await getKpiColumnsFromAstraReport('PSR');

      const sql = queryMock.mock.calls[0][0];
      expect(sql).toContain("division_code NOT IN ('11','22')");
    });

    test('createAstraReportMVQuery uses custom excluded codes in MV SQL', async () => {
      const { createAstraReportMVQuery } = await importService();
      getExcludedDivisionCodesMock.mockResolvedValueOnce(['55', '66']);
      const kpiColumns = [{ tech_kpi_name: 'k', sfe_business_kpi: 'K' }];
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 1 }]]);

      await createAstraReportMVQuery('PSR', kpiColumns);

      const sql = queryMock.mock.calls[0][0];
      expect(sql).toContain("ar.division_code NOT IN ('55','66')");
    });
  });
});
