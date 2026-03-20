import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/reports/helper/campaign-detail-report.helper.js';

describe('campaign-detail-report.helper', () => {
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

  test('mergeCampaignDetailRows merges duplicate keys and sorts unique differing values', async () => {
    const { mergeCampaignDetailRows } = await importModule();

    const rows = mergeCampaignDetailRows([
      { tm_position_id: 1, customer_oce_id: 'c1', time_key: 't1', brand: 'B', note: 'x' },
      { TM_POSITION_ID: 1, CUSTOMER_OCE_ID: 'c1', TIME_KEY: 't1', brand: 'A', note: 'x' },
    ]);

    expect(rows).toEqual([
      expect.objectContaining({
        tm_position_id: 1,
        customer_oce_id: 'c1',
        time_key: 't1',
        brand: 'A,B',
        note: 'x',
      }),
    ]);
  });

  test('mergeCampaignDetailRows preserves first value when all merged values are empty and returns input for empty/non-array', async () => {
    const { mergeCampaignDetailRows } = await importModule();

    expect(mergeCampaignDetailRows([])).toEqual([]);
    expect(mergeCampaignDetailRows(null)).toBeNull();
    expect(
      mergeCampaignDetailRows([
        { tm_position_id: 1, customer_oce_id: 'c1', time_key: 't1', note: '' },
        { tm_position_id: 1, customer_oce_id: 'c1', time_key: 't1', note: '   ' },
      ])
    ).toEqual([
      expect.objectContaining({
        note: '',
      }),
    ]);
  });

  test('fetchCampaignDetailRows and getCampaignDetailReport delegate correctly', async () => {
    const { fetchCampaignDetailRows, getCampaignDetailReport } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([{ a: 1 }]);
    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    await expect(fetchCampaignDetailRows('u@test.com', { x: 1 }, 'ASM', { a: 1 })).resolves.toEqual([
      { a: 1 },
    ]);
    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { x: 1 },
      'ASM',
      { a: 1 },
      expect.objectContaining({
        tableName: 'mv_campaign_report',
        positionColumn: 'tm_position_id',
      })
    );

    await getCampaignDetailReport('u@test.com', { y: 2 }, { role: 'ASM' });
    expect(executeReportWithQueueMock).toHaveBeenCalledWith({
      email: 'u@test.com',
      filters: { y: 2 },
      reportKey: 'campaign_detail',
      routeVersion: 'v1',
      role: 'ASM',
    });
  });
});
