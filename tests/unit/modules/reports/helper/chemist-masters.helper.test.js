import { jest } from '@jest/globals';

const MODULE_PATH = '../../../../../src/modules/reports/helper/chemist-masters.helper.js';

describe('chemist-masters.helper', () => {
  let fetchMvReportRowsMock;
  let executeReportWithQueueMock;

  const importModule = async () => {
    jest.resetModules();
    fetchMvReportRowsMock = jest.fn();
    executeReportWithQueueMock = jest.fn();

    jest.unstable_mockModule(
      '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js',
      () => ({
        fetchMvReportRows: fetchMvReportRowsMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../../src/modules/reports/core/report-handler.base.js',
      () => ({
        executeReportWithQueue: executeReportWithQueueMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/config/export.config.js', () => ({
      DEFAULT_ROUTE_VERSION: 'v1',
    }));

    return import(MODULE_PATH);
  };

  test('fetchChemistMastersRows delegates to fetchMvReportRows and maps fields', async () => {
    const { fetchChemistMastersRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([
      {
        emp_division: 'D1',
        employee_cd: 'E1',
        chemist_name: 'Chem',
        time_key: '2025-03',
      },
    ]);

    const rows = await fetchChemistMastersRows('u@test.com', { q: 1 }, 'ASM', { asm: [1] });

    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { q: 1 },
      'ASM',
      { asm: [1] },
      expect.objectContaining({
        tableName: 'mv_chemist_masters',
        positionColumn: 'emp_position_code',
        reportName: 'Chemist Masters',
      })
    );
    expect(rows).toEqual([
      expect.objectContaining({
        emp_division: 'D1',
        employee_cd: 'E1',
        chemist_name: 'Chem',
        time_key: '2025-03',
      }),
    ]);
  });

  test('fetchChemistMastersRows null-falls missing values', async () => {
    const { fetchChemistMastersRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([{}]);

    expect(await fetchChemistMastersRows('u@test.com')).toEqual([
      expect.objectContaining({
        emp_division: null,
        employee_cd: null,
        time_key: null,
      }),
    ]);
  });

  test('getChemistMastersReport delegates to executeReportWithQueue', async () => {
    const { getChemistMastersReport } = await importModule();
    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    await getChemistMastersReport('u@test.com', { a: 1 }, { role: 'ASM' });

    expect(executeReportWithQueueMock).toHaveBeenCalledWith({
      email: 'u@test.com',
      filters: { a: 1 },
      reportKey: 'chemist_masters',
      routeVersion: 'v1',
      role: 'ASM',
    });
  });
});
