import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/reports/helper/hcp-masters-report.helper.js';

describe('hcp-masters-report.helper', () => {
  const fetchMvReportRowsMock = jest.fn();
  const executeReportWithQueueMock = jest.fn();

  const importModule = async () => {
    jest.resetModules();
    fetchMvReportRowsMock.mockReset();
    executeReportWithQueueMock.mockReset();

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

  test('fetchHcpMastersRows calls fetchMvReportRows with mv_hcp_masters options', async () => {
    const { fetchHcpMastersRows } = await importModule();
    const rows = [{ doctor_name: 'Dr. A', emp_division: 'D1' }];
    fetchMvReportRowsMock.mockResolvedValueOnce(rows);

    const result = await fetchHcpMastersRows(
      'user@test.com',
      { division: ['D1'] },
      'ASM',
      { asmAlignmentIds: ['A1'] }
    );

    expect(result).toEqual(rows);
    expect(fetchMvReportRowsMock).toHaveBeenCalledTimes(1);
    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'user@test.com',
      { division: ['D1'] },
      'ASM',
      { asmAlignmentIds: ['A1'] },
      {
        tableName: 'mv_hcp_masters',
        positionColumn: 'emp_position_cd',
        reportName: 'HCP Masters',
        filterColumns: {
          tm: 'emp_position_cd',
          sm: 'sm_alignment_id',
          rsm: 'rsm_alignment_id',
          asm: 'asm_alignment_id',
        },
        divisionCodeColumn: 'division_code',
        divisionNameColumn: 'emp_division',
        clusterColumn: 'vertical',
      }
    );
  });

  test('getHcpMastersReport delegates to executeReportWithQueue with reportKey hcp_masters', async () => {
    const { getHcpMastersReport } = await importModule();
    executeReportWithQueueMock.mockResolvedValueOnce({ jobId: 'j1', status: 'queued' });

    const context = { role: 'ASM', hierarchy: {}, isAdmin: false };
    const res = await getHcpMastersReport('user@test.com', { foo: 'bar' }, context);

    expect(executeReportWithQueueMock).toHaveBeenCalledTimes(1);
    const arg = executeReportWithQueueMock.mock.calls[0][0];
    expect(arg).toMatchObject({
      email: 'user@test.com',
      filters: { foo: 'bar' },
      reportKey: 'hcp_masters',
    });
    expect(res).toEqual({ jobId: 'j1', status: 'queued' });
  });

  test('uses default filters and context when omitted', async () => {
    const { fetchHcpMastersRows, getHcpMastersReport } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([]);
    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    await fetchHcpMastersRows('default@test.com');
    await getHcpMastersReport('default@test.com');

    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'default@test.com',
      {},
      undefined,
      undefined,
      expect.any(Object)
    );
    expect(executeReportWithQueueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'default@test.com',
        filters: {},
        reportKey: 'hcp_masters',
      })
    );
  });
});
