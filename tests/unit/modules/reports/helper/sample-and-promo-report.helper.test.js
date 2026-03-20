import { jest } from '@jest/globals';

const MODULE_PATH = '../../../../../src/modules/reports/helper/sample-and-promo-report.helper.js';

describe('sample-and-promo-report.helper', () => {
  let executeReportWithQueueMock;
  let fetchMvReportRowsMock;

  const importModule = async () => {
    jest.resetModules();
    executeReportWithQueueMock = jest.fn();
    fetchMvReportRowsMock = jest.fn();

    jest.unstable_mockModule(
      '../../../../../src/modules/reports/core/report-handler.base.js',
      () => ({
        executeReportWithQueue: executeReportWithQueueMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js',
      () => ({
        fetchMvReportRows: fetchMvReportRowsMock,
      })
    );

    jest.unstable_mockModule('../../../../../src/config/export.config.js', () => ({
      DEFAULT_ROUTE_VERSION: 'v1',
    }));

    return import(MODULE_PATH);
  };

  test('fetchSampleAndPromoRows delegates to fetchMvReportRows with sample/promo config and shapes result', async () => {
    const { fetchSampleAndPromoRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([
      {
        time_key: '2025-03-10',
        tm_position_id: 1,
        tm_position_code: 'TM-1',
        tm_id: 123,
        tm_desc: 'John',
        division_code: 'D1',
        division_name: 'Division 1',
        tm_hq_id: 'HQ1',
        tm_hq_name: 'HQ Name',
        asm_position_id: 'A1',
        asm_position_name: 'ASM 1',
        asm: 'Asm Name',
        rsm_position_id: 'R1',
        rsm_position_name: 'RSM 1',
        rsm: 'Rsm Name',
        sm_position_id: 'S1',
        sm_position_name: 'SM 1',
        sm: 'Sm Name',
        customer_oce_id: 'oce',
        customer_id: 'cust',
        customer_desc: 'Customer',
        customer_type: 'HCP',
        customer_classification: 'A',
        customer_speciality: 'Cardio',
        customer_segment: 'SEG',
        customer_tagging: 'TAG',
        customer_category: 'CAT',
        product_type: 'SAMPLE',
        product_name: 'Prod',
        quantity: 5,
        vertical: 'ACUTE',
      },
    ]);

    const rows = await fetchSampleAndPromoRows(
      'user@test.com',
      { month: 'current_month' },
      'PSR',
      { tmPositionCodes: [1] }
    );

    expect(fetchMvReportRowsMock).toHaveBeenCalledWith(
      'user@test.com',
      { month: 'current_month' },
      'PSR',
      { tmPositionCodes: [1] },
      expect.objectContaining({
        tableName: 'mv_sample_and_promo_report',
        positionColumn: 'tm_position_id',
        reportName: 'Sample and Promo Report',
        filterColumns: {
          tm: 'tm_position_id',
          sm: 'sm_position_id',
          rsm: 'rsm_position_id',
          asm: 'asm_position_id',
        },
        divisionCodeColumn: 'division_code',
        divisionNameColumn: 'division_name',
        clusterColumn: 'vertical',
      })
    );

    expect(rows).toEqual([
      expect.objectContaining({
        time_key: '2025-03-10',
        tm_position_id: 1,
        tm_position_name: 'TM-1',
        tm_id: 123,
        tm_desc: 'John',
        division_code: 'D1',
        division_name: 'Division 1',
        tm_hq_id: 'HQ1',
        tm_hq_name: 'HQ Name',
        asm_position_id: 'A1',
        asm_position_name: 'ASM 1',
        asm_name: 'Asm Name',
        rsm_position_id: 'R1',
        rsm_position_name: 'RSM 1',
        rsm_name: 'Rsm Name',
        sm_position_id: 'S1',
        sm_position_name: 'SM 1',
        sm_name: 'Sm Name',
        customer_oce_id: 'oce',
        customer_id: 'cust',
        customer_desc: 'Customer',
        customer_type: 'HCP',
        customer_classification: 'A',
        customer_speciality: 'Cardio',
        customer_segment: 'SEG',
        customer_tagging: 'TAG',
        customer_category: 'CAT',
        product_type: 'SAMPLE',
        product_name: 'Prod',
        quantity: 5,
        vertical: 'ACUTE',
      }),
    ]);
  });

  test('fetchSampleAndPromoRows falls back to sample_quantity and null defaults', async () => {
    const { fetchSampleAndPromoRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([
      {
        sample_quantity: 7,
      },
    ]);

    const rows = await fetchSampleAndPromoRows('user@test.com');

    expect(rows).toEqual([
      {
        time_key: null,
        tm_position_id: null,
        tm_position_name: null,
        tm_id: null,
        tm_desc: null,
        division_code: null,
        division_name: null,
        tm_hq_id: null,
        tm_hq_name: null,
        asm_position_id: null,
        asm_position_name: null,
        asm_name: null,
        rsm_position_id: null,
        rsm_position_name: null,
        rsm_name: null,
        sm_position_id: null,
        sm_position_name: null,
        sm_name: null,
        customer_oce_id: null,
        customer_id: null,
        customer_desc: null,
        customer_type: null,
        customer_classification: null,
        customer_speciality: null,
        customer_segment: null,
        customer_tagging: null,
        customer_category: null,
        product_type: null,
        product_name: null,
        quantity: 7,
        vertical: null,
      },
    ]);
  });

  test('getSampleAndPromoReport delegates to executeReportWithQueue', async () => {
    const { getSampleAndPromoReport } = await importModule();
    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    const res = await getSampleAndPromoReport('user@test.com', { f: 1 }, { role: 'PSR' });

    expect(executeReportWithQueueMock).toHaveBeenCalledWith({
      email: 'user@test.com',
      filters: { f: 1 },
      reportKey: 'sample_and_promo',
      routeVersion: 'v1',
      role: 'PSR',
    });
    expect(res).toEqual({ ok: true });
  });

  test('fetchSampleAndPromoRows uses zero quantity fallback', async () => {
    const { fetchSampleAndPromoRows } = await importModule();
    fetchMvReportRowsMock.mockResolvedValueOnce([{}]);

    const [row] = await fetchSampleAndPromoRows('user@test.com');

    expect(row.quantity).toBe(0);
  });

  test('getSampleAndPromoReport uses default filters/context', async () => {
    const { getSampleAndPromoReport } = await importModule();
    executeReportWithQueueMock.mockResolvedValueOnce({ ok: true });

    await getSampleAndPromoReport('user@test.com');

    expect(executeReportWithQueueMock).toHaveBeenCalledWith({
      email: 'user@test.com',
      filters: {},
      reportKey: 'sample_and_promo',
      routeVersion: 'v1',
    });
  });
});
