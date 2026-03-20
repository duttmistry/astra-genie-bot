import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-astra-report-s3.service.js';

describe('mv-astra-report-s3.service', () => {
  let queryMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;
  let getExcludedDivisionCodesMock;
  let resolveMVNameMock;
  let consoleLogSpy;
  let consoleErrorSpy;
  let consoleWarnSpy;

  const importModule = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    loggerMock = { info: jest.fn(), error: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);
    getExcludedDivisionCodesMock = jest.fn().mockResolvedValue(['77', '88']);
    resolveMVNameMock = jest.fn((role) => `gg_india_sfe.mv_${role.toLowerCase()}_astra_report_s3`);
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    jest.unstable_mockModule('../../../../../src/config/database.js', () => ({
      sequelize: {
        query: queryMock,
        QueryTypes: { SELECT: 'SELECT' },
      },
    }));
    jest.unstable_mockModule('../../../../../src/utils/astra-report.util.js', () => ({
      ASTRA_REPORT_ROLES: ['PSR', 'ASM'],
      resolveMVName: resolveMVNameMock,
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
        ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY: 'key',
        DEFAULT_EXCLUDED_DIVISION_CODES: ['77', '88'],
      })
    );

    return import(MODULE_PATH);
  };

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
    consoleWarnSpy?.mockRestore();
  });

  test('buildDivisionExclusionSql handles empty and escaped values', async () => {
    const mod = await importModule();

    expect(mod.DEFAULT_EXCLUDED_DIVISION_CODES).toEqual(['77', '88']);
    expect(mod.ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY).toBe('key');
    expect(mod.buildDivisionExclusionSql([], 'ar.division_code')).toBe(' AND 1=1');
    expect(mod.buildDivisionExclusionSql(["O'Brien"], 'ar.division_code')).toBe(
      " AND ar.division_code NOT IN ('O''Brien')"
    );
  });

  test('creates KPI column MV from S3 and returns success', async () => {
    const { createKpiColumnsMaterializedViewFromS3 } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 5 }]]);

    const result = await createKpiColumnsMaterializedViewFromS3();

    expect(queryMock.mock.calls[0][0]).toContain('mv_astra_report_kpis');
    expect(queryMock.mock.calls[0][0]).toContain("ar.division_code NOT IN ('77','88')");
    expect(result).toEqual({
      success: true,
      message: 'KPI columns S3 materialized view created successfully',
      recordCount: 5,
    });
  });

  test('throws when KPI column MV creation fails', async () => {
    const { createKpiColumnsMaterializedViewFromS3 } = await importModule();
    queryMock.mockRejectedValueOnce(new Error('db down'));

    await expect(createKpiColumnsMaterializedViewFromS3()).rejects.toThrow(
      'Failed to create KPI columns S3 materialized view: db down'
    );
  });

  test('fetches KPI columns from S3 by role', async () => {
    const { getKpiColumnsFromAstraReportS3 } = await importModule();
    queryMock.mockResolvedValueOnce([{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }]);

    const result = await getKpiColumnsFromAstraReportS3('PSR');

    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('WHERE role = :role'),
      expect.objectContaining({
        replacements: { role: 'PSR' },
      })
    );
    expect(result).toEqual([{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }]);
  });

  test('throws when fetching KPI columns from S3 fails', async () => {
    const { getKpiColumnsFromAstraReportS3 } = await importModule();
    queryMock.mockRejectedValueOnce(new Error('bad query'));

    await expect(getKpiColumnsFromAstraReportS3('ASM')).rejects.toThrow(
      'Failed to fetch KPI columns for role: ASM'
    );
  });

  test('createAstraReportS3MVQuery validates role and KPI columns', async () => {
    const { createAstraReportS3MVQuery } = await importModule();

    await expect(createAstraReportS3MVQuery()).resolves.toEqual({
      success: false,
      message: 'Role is required to create Astra Report materialized view',
      recordCount: 0,
    });
    await expect(createAstraReportS3MVQuery('PSR', [])).resolves.toEqual({
      success: false,
      message: 'No KPI columns found for role: PSR',
      recordCount: 0,
    });
  });

  test('creates Astra S3 MV with dynamic KPI columns and filters missing headers', async () => {
    const { createAstraReportS3MVQuery } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 9 }]]);

    const result = await createAstraReportS3MVQuery('PSR', [
      { tech_kpi_name: 'sales_kpi', sfe_business_kpi: 'Sales' },
      { tech_kpi_name: 'missing_header', sfe_business_kpi: '' },
    ]);

    expect(consoleWarnSpy).toHaveBeenCalled();
    expect(queryMock.mock.calls[0][0]).toContain('AS "sales_kpi"');
    expect(queryMock.mock.calls[0][0]).not.toContain('missing_header');
    expect(result).toEqual({
      success: true,
      message: 'S3 Materialized view created successfully for role: PSR',
      recordCount: 9,
    });
  });

  test('returns failure when Astra S3 MV creation query fails', async () => {
    const { createAstraReportS3MVQuery } = await importModule();
    queryMock.mockRejectedValueOnce(new Error('syntax'));

    const result = await createAstraReportS3MVQuery('ASM', [
      { tech_kpi_name: 'k1', sfe_business_kpi: 'K1' },
    ]);

    expect(result).toEqual({
      success: false,
      message: 'S3 Materialized view creation failed for role: ASM',
      recordCount: 0,
      error: 'syntax',
    });
  });

  test('getAstraReportS3DataRoleWise handles missing role, empty KPI set, success and failure', async () => {
    const mod = await importModule();

    await expect(mod.getAstraReportS3DataRoleWise()).resolves.toEqual({
      success: false,
      message: 'Role is required to fetch Astra report data',
    });

    queryMock.mockResolvedValueOnce([]);
    await expect(mod.getAstraReportS3DataRoleWise('PSR')).resolves.toEqual({
      success: false,
      message: 'No KPI columns found for role: PSR',
      recordCount: 0,
    });

    queryMock
      .mockResolvedValueOnce([{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([[{ count: 3 }]]);
    await expect(mod.getAstraReportS3DataRoleWise('PSR')).resolves.toEqual({
      success: true,
      message: 'Astra report S3 MV created for role: PSR',
      recordCount: 3,
    });

    queryMock.mockRejectedValueOnce(new Error('boom'));
    await expect(mod.getAstraReportS3DataRoleWise('ASM')).resolves.toEqual({
      success: false,
      message: 'Failed Astra report S3 processing for role: ASM',
      recordCount: 0,
      error: 'Failed to fetch KPI columns for role: ASM',
    });
  });

  test('refreshMaterializedViewsFromS3Service refreshes roles and logs cron context', async () => {
    const mod = await importModule();
    queryMock
      .mockResolvedValueOnce([{ tech_kpi_name: 'k1', sfe_business_kpi: 'K1' }])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([[{ count: 1 }]])
      .mockResolvedValueOnce([{ tech_kpi_name: 'k2', sfe_business_kpi: 'K2' }])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([[{ count: 2 }]]);

    const result = await mod.refreshMaterializedViewsFromS3Service({ calledFromCron: true });

    expect(result).toEqual({
      message: 'All S3 materialized views refreshed successfully',
      roles: {
        PSR: { message: 'Astra report S3 MV created for role: PSR', recordCount: 1 },
        ASM: { message: 'Astra report S3 MV created for role: ASM', recordCount: 2 },
      },
    });
    expect(loggerMock.info).toHaveBeenCalledWith(
      expect.stringContaining('Role PSR:'),
      expect.any(Object)
    );
    expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('astra_report');
  });

  test('refreshMaterializedViewsFromS3Service throws when a role fails', async () => {
    const mod = await importModule();
    queryMock.mockResolvedValueOnce([]);

    await expect(mod.refreshMaterializedViewsFromS3Service({ calledFromCron: true })).rejects.toThrow(
      'No KPI columns found for role: PSR'
    );
    expect(loggerMock.error).toHaveBeenCalledWith(
      expect.stringContaining('Role PSR:'),
      expect.objectContaining({ role: 'PSR' })
    );
  });
});
