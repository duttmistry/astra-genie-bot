import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/reports/helper/rcpa-report.helper.js';

describe('rcpa-report.helper', () => {
  let fetchMvReportRowsMock;
  let executeReportWithQueueMock;

  const importModule = async () => {
    jest.resetModules();
    fetchMvReportRowsMock = jest.fn();
    executeReportWithQueueMock = jest.fn();

    jest.unstable_mockModule('../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js', () => ({
      fetchMvReportRows: fetchMvReportRowsMock,
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/reports/core/report-handler.base.js',
      () => ({
        executeReportWithQueue: executeReportWithQueueMock,
      })
    );

    return import(MODULE_PATH);
  };

  test('fetchRcpaRows delegates filters as-is to fetchMvReportRows', async () => {
    const { fetchRcpaRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([{ row_fp: 1 }]);

    const result = await fetchRcpaRows(
      'user@test.com',
      { month: ['Jan'], MONTH: ['FEB'], division: ['D1'] },
      'ASM',
      { asmAlignmentIds: ['A1'] }
    );

    expect(result).toEqual([{ row_fp: 1 }]);
    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'user@test.com',
      { month: ['Jan'], MONTH: ['FEB'], division: ['D1'] },
      'ASM',
      { asmAlignmentIds: ['A1'] },
      {
        tableName: 'mv_rcpa_report_s3',
        positionColumn: 'tm_position',
        reportName: 'RCPA Report',
        filterColumns: {
          tm: 'tm_position',
          sm: 'sm_position_id',
          rsm: 'rsm_position_id',
          asm: 'asm_position_id',
        },
        divisionCodeColumn: 'division_code',
        divisionNameColumn: 'division',
        clusterColumn: 'vertical',
      }
    );
  });

  test('getRcpaReport delegates to queue handler with defaults', async () => {
    const { getRcpaReport } = await importModule();
    executeReportWithQueueMock.mockResolvedValueOnce({ status: 'queued' });

    const result = await getRcpaReport('user@test.com');

    expect(executeReportWithQueueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'user@test.com',
        filters: {},
        reportKey: 'rcpa',
      })
    );
    expect(result).toEqual({ status: 'queued' });
  });
});
