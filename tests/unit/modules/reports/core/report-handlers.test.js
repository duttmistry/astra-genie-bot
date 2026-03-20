import { jest } from '@jest/globals';

// From tests/unit/modules/reports/core/ -> 5 levels up to Backend, then src/
const REPORT_HANDLERS_PATH = '../../../../../src/modules/reports/core/report-handlers.js';
const ASTRA_SERVICE_PATH = '../../../../../src/modules/reports/services/astra-report.service.js';
const EXPORT_UTIL_PATH = '../../../../../src/utils/exportAstraReportToExcel.util.js';

describe('report-handlers (astra_report exportToExcel)', () => {
  let getAstraSfeKeysMock;
  let exportAstraReportToExcelMock;

  const setupMocks = async () => {
    jest.resetModules();
    getAstraSfeKeysMock = jest.fn().mockResolvedValue({ data: [] });
    exportAstraReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: '/exports/Astra_Report.xlsx',
      fileName: 'Astra_Report.xlsx',
    });

    jest.unstable_mockModule(ASTRA_SERVICE_PATH, () => ({
      getAstraSfeKeys: getAstraSfeKeysMock,
    }));
    jest.unstable_mockModule(EXPORT_UTIL_PATH, () => ({
      exportAstraReportToExcel: exportAstraReportToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('astra_report');
    return handler;
  };

  test('when astraSfeKeys provided and non-empty, uses them and does not call getAstraSfeKeys', async () => {
    const handler = await setupMocks();
    const data = { ASMData: { rows: [] }, rsmData: { rows: [] }, TMData: { rows: [] } };
    const keys = [
      {
        sfe_business_kpi: 'K1',
        tech_kpi_name: 'k1',
        kpi_category: 'Cat',
        kpi_category_order: 1,
        kpi_order: 1,
        role: 'ASM',
      },
    ];
    const filters = { month: '2024-01', division: ['D1'] };

    const result = await handler.exportToExcel(data, keys, filters);

    expect(getAstraSfeKeysMock).not.toHaveBeenCalled();
    expect(exportAstraReportToExcelMock).toHaveBeenCalledTimes(1);
    expect(exportAstraReportToExcelMock).toHaveBeenCalledWith(data, keys);
    expect(result).toEqual({
      filePath: '/exports/Astra_Report.xlsx',
      fileName: 'Astra_Report.xlsx',
    });
  });

  test('when astraSfeKeys empty, fetches keys via getAstraSfeKeys with filters and exports', async () => {
    const handler = await setupMocks();
    const fetchedKeys = [
      {
        sfe_business_kpi: 'Fetched KPI',
        tech_kpi_name: 'fetched_kpi',
        kpi_category: 'Cat',
        kpi_category_order: 1,
        kpi_order: 1,
        role: 'ASM',
      },
    ];
    getAstraSfeKeysMock.mockResolvedValueOnce({ data: fetchedKeys });

    const data = { ASMData: { rows: [] } };
    const filters = { month: '2024-02', division: ['North'], email: 'u@test.com', role: 'ASM' };

    await handler.exportToExcel(data, [], filters);

    expect(getAstraSfeKeysMock).toHaveBeenCalledTimes(1);
    expect(getAstraSfeKeysMock).toHaveBeenCalledWith(filters);
    expect(exportAstraReportToExcelMock).toHaveBeenCalledWith(data, fetchedKeys);
  });

  test('when astraSfeKeys null/undefined, fetches keys with empty object when filters not provided', async () => {
    const handler = await setupMocks();
    getAstraSfeKeysMock.mockResolvedValueOnce({ data: [] });

    const data = { ASMData: { rows: [] } };

    await handler.exportToExcel(data, null);

    expect(getAstraSfeKeysMock).toHaveBeenCalledWith({});
    expect(exportAstraReportToExcelMock).toHaveBeenCalledWith(data, []);
  });
});

describe('report-handlers (call_and_rcpa_report exportToExcel)', () => {
  const CALL_RCPA_EXPORT_UTIL_PATH =
    '../../../../../src/utils/exportCallAndRcpaStatusReportToExcel.util.js';

  test('when context.role is ADMIN, calls export with exportFormat csv', async () => {
    jest.resetModules();
    const exportCallAndRcpaStatusReportToExcelMock = jest
      .fn()
      .mockResolvedValue({
        filePath: '/exports/Call_And_RCPA.csv',
        fileName: 'Call_And_RCPA.csv',
      });

    jest.unstable_mockModule(CALL_RCPA_EXPORT_UTIL_PATH, () => ({
      exportCallAndRcpaStatusReportToExcel: exportCallAndRcpaStatusReportToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('call_and_rcpa_report');

    const rows = [{ time_key: '2026-01-01', employee_cd: 'E1' }];
    const result = await handler.exportToExcel(
      rows,
      null,
      null,
      { role: 'ADMIN' }
    );

    expect(exportCallAndRcpaStatusReportToExcelMock).toHaveBeenCalledTimes(1);
    expect(exportCallAndRcpaStatusReportToExcelMock).toHaveBeenCalledWith(
      rows,
      { exportFormat: 'csv' }
    );
    expect(result.fileName).toBe('Call_And_RCPA.csv');
  });

  test('when context.role is not ADMIN, calls export with exportFormat xlsx', async () => {
    jest.resetModules();
    const exportCallAndRcpaStatusReportToExcelMock = jest
      .fn()
      .mockResolvedValue({
        filePath: '/exports/Call_And_RCPA.xlsx',
        fileName: 'Call_And_RCPA.xlsx',
      });

    jest.unstable_mockModule(CALL_RCPA_EXPORT_UTIL_PATH, () => ({
      exportCallAndRcpaStatusReportToExcel: exportCallAndRcpaStatusReportToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('call_and_rcpa_report');

    const rows = [{ time_key: '2026-01-01' }];
    await handler.exportToExcel(rows, null, null, { role: 'ASM' });

    expect(exportCallAndRcpaStatusReportToExcelMock).toHaveBeenCalledWith(
      rows,
      { exportFormat: 'xlsx' }
    );
  });

  test('when context is missing or has no role, calls export with exportFormat xlsx', async () => {
    jest.resetModules();
    const exportCallAndRcpaStatusReportToExcelMock = jest
      .fn()
      .mockResolvedValue({
        filePath: '/exports/Call_And_RCPA.xlsx',
        fileName: 'Call_And_RCPA.xlsx',
      });

    jest.unstable_mockModule(CALL_RCPA_EXPORT_UTIL_PATH, () => ({
      exportCallAndRcpaStatusReportToExcel: exportCallAndRcpaStatusReportToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('call_and_rcpa_report');

    const rows = [];
    await handler.exportToExcel(rows, null, null, {});
    expect(exportCallAndRcpaStatusReportToExcelMock).toHaveBeenCalledWith(
      rows,
      { exportFormat: 'xlsx' }
    );
  });
});

describe('report-handlers (daily_call_report)', () => {
  const DAILY_CALL_HELPER_PATH =
    '../../../../../src/modules/reports/helper/daily-call-detail-report.helper.js';
  const EXPORT_DAILY_CALL_UTIL_PATH =
    '../../../../../src/utils/exportDailyCallDetailReportToExcel.util.js';

  test('fetchData calls fetchDailyCallDetailRows then mergeDailyCallDetailRows and returns merged rows', async () => {
    jest.resetModules();
    const rawRows = [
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
        division_code: 'D2',
      },
    ];
    const mergedRows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
        division_code: 'D1,D2',
      },
    ];
    const fetchDailyCallDetailRowsMock = jest.fn().mockResolvedValue(rawRows);
    const mergeDailyCallDetailRowsMock = jest.fn().mockReturnValue(mergedRows);

    jest.unstable_mockModule(DAILY_CALL_HELPER_PATH, () => ({
      fetchDailyCallDetailRows: fetchDailyCallDetailRowsMock,
      mergeDailyCallDetailRows: mergeDailyCallDetailRowsMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('daily_call_report');

    const email = 'user@test.com';
    const filters = { month: 'current_month' };
    const role = 'PSR';
    const hierarchy = { tmPositionCodes: ['10'] };

    const result = await handler.fetchData(email, filters, role, hierarchy);

    expect(fetchDailyCallDetailRowsMock).toHaveBeenCalledTimes(1);
    expect(fetchDailyCallDetailRowsMock).toHaveBeenCalledWith(
      email,
      filters,
      role,
      hierarchy
    );
    expect(mergeDailyCallDetailRowsMock).toHaveBeenCalledTimes(1);
    expect(mergeDailyCallDetailRowsMock).toHaveBeenCalledWith(rawRows);
    expect(result).toEqual(mergedRows);
  });

  test('exportToExcel delegates to exportDailyCallDetailReportToExcel', async () => {
    jest.resetModules();
    const exportDailyCallDetailReportToExcelMock = jest
      .fn()
      .mockResolvedValue({
        filePath: '/exports/Daily_Call_Detail_Report.xlsx',
        fileName: 'Daily_Call_Detail_Report.xlsx',
      });

    jest.unstable_mockModule(DAILY_CALL_HELPER_PATH, () => ({
      fetchDailyCallDetailRows: jest.fn(),
      mergeDailyCallDetailRows: jest.fn((rows) => rows),
    }));
    jest.unstable_mockModule(EXPORT_DAILY_CALL_UTIL_PATH, () => ({
      exportDailyCallDetailReportToExcel: exportDailyCallDetailReportToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('daily_call_report');

    const rows = [
      {
        time_key: '2025-01-15',
        emp_position_code: 'P1',
        drl_customer_oce_id: 'C1',
        cegedim_event_id: 'E1',
      },
    ];

    const result = await handler.exportToExcel(rows);

    expect(exportDailyCallDetailReportToExcelMock).toHaveBeenCalledTimes(1);
    expect(exportDailyCallDetailReportToExcelMock).toHaveBeenCalledWith(rows);
    expect(result).toEqual({
      filePath: '/exports/Daily_Call_Detail_Report.xlsx',
      fileName: 'Daily_Call_Detail_Report.xlsx',
    });
  });

  test('isEmptyCheck returns true for empty or non-array rows', async () => {
    jest.resetModules();
    jest.unstable_mockModule(DAILY_CALL_HELPER_PATH, () => ({
      fetchDailyCallDetailRows: jest.fn(),
      mergeDailyCallDetailRows: jest.fn((rows) => rows),
    }));
    jest.unstable_mockModule(EXPORT_DAILY_CALL_UTIL_PATH, () => ({
      exportDailyCallDetailReportToExcel: jest.fn(),
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('daily_call_report');

    expect(handler.isEmptyCheck([])).toBe(true);
    expect(handler.isEmptyCheck(null)).toBe(true);
    expect(handler.isEmptyCheck(undefined)).toBe(true);
    expect(handler.isEmptyCheck([{ time_key: 'T1' }])).toBe(false);
  });

  test('getRecordCount calls fetchMvReportRowCount with mv_daily_call_detail_report options', async () => {
    jest.resetModules();
    const fetchMvReportRowCountMock = jest.fn().mockResolvedValue(77);

    jest.unstable_mockModule(DAILY_CALL_HELPER_PATH, () => ({
      fetchDailyCallDetailRows: jest.fn(),
      mergeDailyCallDetailRows: jest.fn((rows) => rows),
    }));
    jest.unstable_mockModule(EXPORT_DAILY_CALL_UTIL_PATH, () => ({
      exportDailyCallDetailReportToExcel: jest.fn(),
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js',
      () => ({
        fetchMvReportRows: jest.fn(),
        fetchMvReportRowCount: fetchMvReportRowCountMock,
      })
    );

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('daily_call_report');

    const count = await handler.getRecordCount(
      'u@test.com',
      { month: '2025-01' },
      'ASM',
      { asmAlignmentIds: ['A1'] }
    );

    expect(count).toBe(77);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { month: '2025-01' },
      'ASM',
      { asmAlignmentIds: ['A1'] },
      expect.objectContaining({
        tableName: 'mv_daily_call_detail_report',
        positionColumn: 'emp_position_code',
        reportName: 'Daily Call Detail Report',
        filterColumns: {
          tm: 'emp_position_code',
          sm: 'sm_alignment_id',
          rsm: 'rsm_alignment_id',
          asm: 'asm_alignment_id',
          nsm: 'nsm_alignment_id',
          dh: 'dh_alignment_id',
          vh: 'vh_alignment_id',
        },
      })
    );
  });
});

describe('report-handlers (hcp_masters)', () => {
  const HCP_MASTERS_HELPER_PATH =
    '../../../../../src/modules/reports/helper/hcp-masters-report.helper.js';
  const FETCH_MV_ROWS_HELPER_PATH =
    '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js';
  const HCP_MASTERS_EXPORT_UTIL_PATH =
    '../../../../../src/utils/exportHcpMastersReportToExcel.util.js';

  test('fetchData calls fetchHcpMastersRows and returns rows', async () => {
    jest.resetModules();
    const fetchHcpMastersRowsMock = jest.fn().mockResolvedValue([
      { doctor_name: 'Dr. A', emp_division: 'D1' },
    ]);

    jest.unstable_mockModule(HCP_MASTERS_HELPER_PATH, () => ({
      fetchHcpMastersRows: fetchHcpMastersRowsMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('hcp_masters');

    const email = 'user@test.com';
    const filters = {};
    const role = 'ASM';
    const hierarchy = { asmAlignmentIds: ['A1'] };

    const result = await handler.fetchData(email, filters, role, hierarchy);

    expect(fetchHcpMastersRowsMock).toHaveBeenCalledTimes(1);
    expect(fetchHcpMastersRowsMock).toHaveBeenCalledWith(
      email,
      filters,
      role,
      hierarchy
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ doctor_name: 'Dr. A', emp_division: 'D1' });
  });

  test('exportToExcel delegates to exportHcpMastersReportToExcelFourSheets', async () => {
    jest.resetModules();
    jest.unstable_mockModule(HCP_MASTERS_HELPER_PATH, () => ({
      fetchHcpMastersRows: jest.fn(),
    }));
    const exportHcpMastersReportToExcelFourSheetsMock = jest.fn().mockResolvedValue({
      filePath: '/exports/HCP_Masters.xlsx',
      fileName: 'HCP_Masters.xlsx',
    });
    jest.unstable_mockModule(HCP_MASTERS_EXPORT_UTIL_PATH, () => ({
      exportHcpMastersReportToExcelFourSheets: exportHcpMastersReportToExcelFourSheetsMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('hcp_masters');

    const rows = [{ doctor_name: 'Dr. B' }, { doctor_name: 'Dr. C' }];
    const result = await handler.exportToExcel(rows);

    expect(exportHcpMastersReportToExcelFourSheetsMock).toHaveBeenCalledTimes(1);
    expect(exportHcpMastersReportToExcelFourSheetsMock).toHaveBeenCalledWith(rows);
    expect(result).toEqual({
      filePath: '/exports/HCP_Masters.xlsx',
      fileName: 'HCP_Masters.xlsx',
    });
  });

  test('isEmptyCheck returns true for empty or non-array', async () => {
    jest.resetModules();
    jest.unstable_mockModule(HCP_MASTERS_HELPER_PATH, () => ({
      fetchHcpMastersRows: jest.fn(),
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('hcp_masters');

    expect(handler.isEmptyCheck([])).toBe(true);
    expect(handler.isEmptyCheck(null)).toBe(true);
    expect(handler.isEmptyCheck(undefined)).toBe(true);
    expect(handler.isEmptyCheck([{ doctor_name: 'Dr. X' }])).toBe(false);
  });

  test('getRecordCount calls fetchMvReportRowCount with mv_hcp_masters options', async () => {
    jest.resetModules();
    const fetchMvReportRowCountMock = jest.fn().mockResolvedValue(100);

    jest.unstable_mockModule(HCP_MASTERS_HELPER_PATH, () => ({
      fetchHcpMastersRows: jest.fn(),
    }));
    jest.unstable_mockModule(FETCH_MV_ROWS_HELPER_PATH, () => ({
      fetchMvReportRows: jest.fn(),
      fetchMvReportRowCount: fetchMvReportRowCountMock,
    }));

    await import(REPORT_HANDLERS_PATH);
    const { getReportHandler } =
      await import('../../../../../src/modules/reports/core/report-registry.js');
    const handler = getReportHandler('hcp_masters');

    const email = 'u@test.com';
    const filters = { division: ['D1'] };
    const role = 'RSM';
    const hierarchy = { rsmAlignmentIds: ['R1'] };

    const count = await handler.getRecordCount(email, filters, role, hierarchy);

    expect(count).toBe(100);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledTimes(1);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      email,
      filters,
      role,
      hierarchy,
      expect.objectContaining({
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
      })
    );
  });
});

describe('report-handlers (remaining handlers)', () => {
  const REGISTRY_PATH = '../../../../../src/modules/reports/core/report-registry.js';
  const SAMPLE_PROMO_HELPER_PATH =
    '../../../../../src/modules/reports/helper/sample-and-promo-report.helper.js';
  const SAMPLE_PROMO_EXPORT_PATH =
    '../../../../../src/utils/exportSampleAndPromoReportToExcel.util.js';
  const DAILY_CALL_HELPER_PATH =
    '../../../../../src/modules/reports/helper/daily-call-detail-report.helper.js';
  const CALL_RCPA_HELPER_PATH =
    '../../../../../src/modules/reports/helper/call-and-rcpa-status-report.helper.js';
  const CALL_RCPA_EXPORT_PATH =
    '../../../../../src/utils/exportCallAndRcpaStatusReportToExcel.util.js';
  const RCPA_HELPER_PATH = '../../../../../src/modules/reports/helper/rcpa-report.helper.js';
  const RCPA_EXPORT_PATH = '../../../../../src/utils/exportRcpaReportToExcel.util.js';
  const FETCH_MV_ROWS_HELPER_PATH =
    '../../../../../src/modules/reports/helper/fetchMvReportRows.helper.js';
  const HCP_MASTERS_HELPER_PATH =
    '../../../../../src/modules/reports/helper/hcp-masters-report.helper.js';
  const CAMPAIGN_EXPORT_PATH =
    '../../../../../src/utils/exportCampaignDetailReportToExcel.util.js';
  const CAMPAIGN_HELPER_PATH =
    '../../../../../src/modules/reports/helper/campaign-detail-report.helper.js';
  const CHEMIST_HELPER_PATH =
    '../../../../../src/modules/reports/helper/chemist-masters.helper.js';
  const CHEMIST_EXPORT_PATH =
    '../../../../../src/utils/exportChemistMastersToExcel.util.js';
  const HCP_EXPORT_PATH =
    '../../../../../src/utils/exportHcpMastersReportToExcel.util.js';
  const DAILY_CALL_EXPORT_PATH =
    '../../../../../src/utils/exportDailyCallDetailReportToExcel.util.js';

  const setupAllHandlerMocks = async () => {
    jest.resetModules();

    const registerReportHandlerMock = jest.fn();
    const handlers = new Map();

    const getAstraReportListMock = jest.fn();
    const getAstraReportRecordCountMock = jest.fn();
    const getAstraSfeKeysMock = jest.fn();
    const exportAstraReportToExcelMock = jest.fn();
    const fetchSampleAndPromoRowsMock = jest.fn();
    const exportSampleAndPromoReportToExcelMock = jest.fn();
    const fetchDailyCallDetailRowsMock = jest.fn();
    const mergeDailyCallDetailRowsMock = jest.fn((rows) => rows);
    const exportDailyCallDetailReportToExcelMock = jest.fn();
    const fetchCallAndRcpaStatusRowsMock = jest.fn();
    const exportCallAndRcpaStatusReportToExcelMock = jest.fn();
    const fetchRcpaRowsMock = jest.fn();
    const exportRcpaReportToExcelMock = jest.fn();
    const fetchMvReportRowCountMock = jest.fn();
    const fetchHcpMastersRowsMock = jest.fn();
    const exportCampaignDetailReportToExcelMock = jest.fn();
    const exportHcpMastersReportToExcelFourSheetsMock = jest.fn();
    const fetchCampaignDetailRowsMock = jest.fn();
    const mergeCampaignDetailRowsMock = jest.fn((rows) => rows);
    const fetchChemistMastersRowsMock = jest.fn();
    const exportChemistMastersToExcelMock = jest.fn();

    jest.unstable_mockModule(REGISTRY_PATH, () => ({
      registerReportHandler: (name, handler) => {
        registerReportHandlerMock(name, handler);
        handlers.set(name, handler);
      },
      getReportHandler: (name) => handlers.get(name),
    }));
    jest.unstable_mockModule(ASTRA_SERVICE_PATH, () => ({
      getAstraReportList: getAstraReportListMock,
      getAstraReportRecordCount: getAstraReportRecordCountMock,
      getAstraSfeKeys: getAstraSfeKeysMock,
    }));
    jest.unstable_mockModule(EXPORT_UTIL_PATH, () => ({
      exportAstraReportToExcel: exportAstraReportToExcelMock,
    }));
    jest.unstable_mockModule(SAMPLE_PROMO_HELPER_PATH, () => ({
      fetchSampleAndPromoRows: fetchSampleAndPromoRowsMock,
    }));
    jest.unstable_mockModule(SAMPLE_PROMO_EXPORT_PATH, () => ({
      exportSampleAndPromoReportToExcel: exportSampleAndPromoReportToExcelMock,
    }));
    jest.unstable_mockModule(DAILY_CALL_HELPER_PATH, () => ({
      fetchDailyCallDetailRows: fetchDailyCallDetailRowsMock,
      mergeDailyCallDetailRows: mergeDailyCallDetailRowsMock,
    }));
    jest.unstable_mockModule(DAILY_CALL_EXPORT_PATH, () => ({
      exportDailyCallDetailReportToExcel: exportDailyCallDetailReportToExcelMock,
    }));
    jest.unstable_mockModule(CALL_RCPA_HELPER_PATH, () => ({
      fetchCallAndRcpaStatusRows: fetchCallAndRcpaStatusRowsMock,
    }));
    jest.unstable_mockModule(CALL_RCPA_EXPORT_PATH, () => ({
      exportCallAndRcpaStatusReportToExcel: exportCallAndRcpaStatusReportToExcelMock,
    }));
    jest.unstable_mockModule(RCPA_HELPER_PATH, () => ({
      fetchRcpaRows: fetchRcpaRowsMock,
    }));
    jest.unstable_mockModule(RCPA_EXPORT_PATH, () => ({
      exportRcpaReportToExcel: exportRcpaReportToExcelMock,
    }));
    jest.unstable_mockModule(FETCH_MV_ROWS_HELPER_PATH, () => ({
      fetchMvReportRowCount: fetchMvReportRowCountMock,
    }));
    jest.unstable_mockModule(HCP_MASTERS_HELPER_PATH, () => ({
      fetchHcpMastersRows: fetchHcpMastersRowsMock,
    }));
    jest.unstable_mockModule(CAMPAIGN_EXPORT_PATH, () => ({
      exportCampaignDetailReportToExcel: exportCampaignDetailReportToExcelMock,
    }));
    jest.unstable_mockModule(HCP_EXPORT_PATH, () => ({
      exportHcpMastersReportToExcelFourSheets: exportHcpMastersReportToExcelFourSheetsMock,
    }));
    jest.unstable_mockModule(CAMPAIGN_HELPER_PATH, () => ({
      fetchCampaignDetailRows: fetchCampaignDetailRowsMock,
      mergeCampaignDetailRows: mergeCampaignDetailRowsMock,
    }));
    jest.unstable_mockModule(CHEMIST_HELPER_PATH, () => ({
      fetchChemistMastersRows: fetchChemistMastersRowsMock,
    }));
    jest.unstable_mockModule(CHEMIST_EXPORT_PATH, () => ({
      exportChemistMastersToExcel: exportChemistMastersToExcelMock,
    }));

    await import(REPORT_HANDLERS_PATH);

    return {
      getHandler: (name) => handlers.get(name),
      registerReportHandlerMock,
      getAstraReportListMock,
      getAstraReportRecordCountMock,
      getAstraSfeKeysMock,
      exportAstraReportToExcelMock,
      fetchSampleAndPromoRowsMock,
      exportSampleAndPromoReportToExcelMock,
      fetchDailyCallDetailRowsMock,
      mergeDailyCallDetailRowsMock,
      exportDailyCallDetailReportToExcelMock,
      fetchCallAndRcpaStatusRowsMock,
      exportCallAndRcpaStatusReportToExcelMock,
      fetchRcpaRowsMock,
      exportRcpaReportToExcelMock,
      fetchMvReportRowCountMock,
      fetchHcpMastersRowsMock,
      exportCampaignDetailReportToExcelMock,
      exportHcpMastersReportToExcelFourSheetsMock,
      fetchCampaignDetailRowsMock,
      mergeCampaignDetailRowsMock,
      fetchChemistMastersRowsMock,
      exportChemistMastersToExcelMock,
    };
  };

  test('registers all expected report handlers', async () => {
    const { registerReportHandlerMock } = await setupAllHandlerMocks();

    expect(registerReportHandlerMock).toHaveBeenCalledTimes(8);
    expect(registerReportHandlerMock.mock.calls.map(([name]) => name)).toEqual([
      'astra_report',
      'sample_and_promo',
      'hcp_masters',
      'daily_call_report',
      'call_and_rcpa_report',
      'campaign_detail',
      'chemist_masters',
      'rcpa',
    ]);
  });

  test('astra_report fetchData uses lowercase month and getRecordCount uses MONTH fallback', async () => {
    const {
      getHandler,
      getAstraReportListMock,
      getAstraReportRecordCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('astra_report');

    getAstraReportListMock.mockResolvedValueOnce({ data: { ASMData: { rows: [1] } } });
    getAstraReportRecordCountMock.mockResolvedValueOnce(12);

    const filters = { month: '2025-01', foo: 'bar' };
    await expect(handler.fetchData('u@test.com', filters, 'ASM', { asm: ['1'] })).resolves.toEqual({
      ASMData: { rows: [1] },
    });
    expect(getAstraReportListMock).toHaveBeenCalledWith(
      'u@test.com',
      '2025-01',
      'ASM',
      { asm: ['1'] },
      filters
    );

    const countFilters = { MONTH: '2025-02', division: ['D1'] };
    await expect(
      handler.getRecordCount('u@test.com', countFilters, 'RSM', { rsm: ['2'] })
    ).resolves.toBe(12);
    expect(getAstraReportRecordCountMock).toHaveBeenCalledWith(
      'u@test.com',
      '2025-02',
      'RSM',
      { rsm: ['2'] },
      countFilters
    );
  });

  test('astra_report falls back to null month and empty fetched keys when month filters or fetched key data are missing', async () => {
    const {
      getHandler,
      getAstraReportListMock,
      getAstraReportRecordCountMock,
      getAstraSfeKeysMock,
      exportAstraReportToExcelMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('astra_report');

    getAstraReportListMock.mockResolvedValueOnce({ data: {} });
    getAstraReportRecordCountMock.mockResolvedValueOnce(0);
    getAstraSfeKeysMock.mockResolvedValueOnce({ data: null });
    exportAstraReportToExcelMock.mockResolvedValueOnce({ fileName: 'astra.xlsx' });

    await expect(handler.fetchData('u@test.com', {}, 'TM', {})).resolves.toEqual({});
    expect(getAstraReportListMock).toHaveBeenCalledWith('u@test.com', null, 'TM', {}, {});

    await expect(handler.getRecordCount('u@test.com', {}, 'TM', {})).resolves.toBe(0);
    expect(getAstraReportRecordCountMock).toHaveBeenCalledWith('u@test.com', null, 'TM', {}, {});

    await expect(handler.exportToExcel({}, [], undefined)).resolves.toEqual({ fileName: 'astra.xlsx' });
    expect(exportAstraReportToExcelMock).toHaveBeenCalledWith({}, []);
  });

  test('astra_report isEmptyCheck returns true only when every section has empty rows', async () => {
    const { getHandler } = await setupAllHandlerMocks();
    const handler = getHandler('astra_report');

    expect(handler.isEmptyCheck()).toBe(true);
    expect(
      handler.isEmptyCheck({
        asm: { rows: [] },
        rsm: { rows: [] },
      })
    ).toBe(true);
    expect(
      handler.isEmptyCheck({
        asm: { rows: [] },
        rsm: { rows: [{ id: 1 }] },
      })
    ).toBe(false);
  });

  test('sample_and_promo handler delegates fetch, export, empty check, and record count config', async () => {
    const {
      getHandler,
      fetchSampleAndPromoRowsMock,
      exportSampleAndPromoReportToExcelMock,
      fetchMvReportRowCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('sample_and_promo');

    fetchSampleAndPromoRowsMock.mockResolvedValueOnce([{ id: 1 }]);
    exportSampleAndPromoReportToExcelMock.mockResolvedValueOnce({ fileName: 'sample.xlsx' });
    fetchMvReportRowCountMock.mockResolvedValueOnce(21);

    await expect(handler.fetchData('u@test.com', { month: 'x' }, 'ADMIN', {})).resolves.toEqual([
      { id: 1 },
    ]);
    expect(fetchSampleAndPromoRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { month: 'x' },
      'ADMIN',
      {}
    );

    await expect(handler.exportToExcel([{ id: 1 }])).resolves.toEqual({ fileName: 'sample.xlsx' });
    expect(exportSampleAndPromoReportToExcelMock).toHaveBeenCalledWith([{ id: 1 }]);
    expect(handler.isEmptyCheck([])).toBe(true);
    expect(handler.isEmptyCheck([{ id: 1 }])).toBe(false);

    await expect(
      handler.getRecordCount('u@test.com', { division: ['D1'] }, 'ASM', { asm: ['1'] })
    ).resolves.toBe(21);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { division: ['D1'] },
      'ASM',
      { asm: ['1'] },
      expect.objectContaining({
        tableName: 'mv_sample_and_promo_report',
        positionColumn: 'tm_position_id',
        reportName: 'Sample and Promo Report',
      })
    );
  });

  test('call_and_rcpa_report delegates fetch, empty check, and record count config', async () => {
    const {
      getHandler,
      fetchCallAndRcpaStatusRowsMock,
      fetchMvReportRowCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('call_and_rcpa_report');

    fetchCallAndRcpaStatusRowsMock.mockResolvedValueOnce([{ id: 2 }]);
    fetchMvReportRowCountMock.mockResolvedValueOnce(33);

    await expect(handler.fetchData('u@test.com', { q: 1 }, 'TM', { tm: ['1'] })).resolves.toEqual([
      { id: 2 },
    ]);
    expect(fetchCallAndRcpaStatusRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { q: 1 },
      'TM',
      { tm: ['1'] }
    );
    expect(handler.isEmptyCheck(undefined)).toBe(true);
    expect(handler.isEmptyCheck([{ id: 2 }])).toBe(false);

    await expect(
      handler.getRecordCount('u@test.com', { month: 'x' }, 'SM', { sm: ['2'] })
    ).resolves.toBe(33);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { month: 'x' },
      'SM',
      { sm: ['2'] },
      expect.objectContaining({
        tableName: 'mv_call_and_rcpa_status_report',
        positionColumn: 'emp_position_cd',
        reportName: 'Call and RCPA Status Report',
      })
    );
  });

  test('campaign_detail handler merges fetched rows and delegates export/count', async () => {
    const {
      getHandler,
      fetchCampaignDetailRowsMock,
      mergeCampaignDetailRowsMock,
      exportCampaignDetailReportToExcelMock,
      fetchMvReportRowCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('campaign_detail');

    const rawRows = [{ id: 1 }, { id: 2 }];
    const mergedRows = [{ id: 'merged' }];
    fetchCampaignDetailRowsMock.mockResolvedValueOnce(rawRows);
    mergeCampaignDetailRowsMock.mockReturnValueOnce(mergedRows);
    exportCampaignDetailReportToExcelMock.mockResolvedValueOnce({ fileName: 'campaign.xlsx' });
    fetchMvReportRowCountMock.mockResolvedValueOnce(44);

    await expect(handler.fetchData('u@test.com', { a: 1 }, 'ASM', { asm: ['1'] })).resolves.toEqual(
      mergedRows
    );
    expect(fetchCampaignDetailRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { a: 1 },
      'ASM',
      { asm: ['1'] }
    );
    expect(mergeCampaignDetailRowsMock).toHaveBeenCalledWith(rawRows);

    await expect(handler.exportToExcel(mergedRows)).resolves.toEqual({ fileName: 'campaign.xlsx' });
    expect(exportCampaignDetailReportToExcelMock).toHaveBeenCalledWith(mergedRows);
    expect(handler.isEmptyCheck(null)).toBe(true);
    expect(handler.isEmptyCheck([{ id: 1 }])).toBe(false);

    await expect(
      handler.getRecordCount('u@test.com', { b: 2 }, 'RSM', { rsm: ['3'] })
    ).resolves.toBe(44);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { b: 2 },
      'RSM',
      { rsm: ['3'] },
      expect.objectContaining({
        tableName: 'mv_campaign_report',
        positionColumn: 'tm_position_id',
        reportName: 'Campaign Detail Report',
      })
    );
  });

  test('chemist_masters handler delegates fetch, export, empty check, and count config', async () => {
    const {
      getHandler,
      fetchChemistMastersRowsMock,
      exportChemistMastersToExcelMock,
      fetchMvReportRowCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('chemist_masters');

    fetchChemistMastersRowsMock.mockResolvedValueOnce([{ id: 3 }]);
    exportChemistMastersToExcelMock.mockResolvedValueOnce({ fileName: 'chemist.xlsx' });
    fetchMvReportRowCountMock.mockResolvedValueOnce(55);

    await expect(handler.fetchData('u@test.com', { c: 3 }, 'TM', { tm: ['1'] })).resolves.toEqual([
      { id: 3 },
    ]);
    expect(fetchChemistMastersRowsMock).toHaveBeenCalledWith(
      'u@test.com',
      { c: 3 },
      'TM',
      { tm: ['1'] }
    );

    await expect(handler.exportToExcel([{ id: 3 }])).resolves.toEqual({ fileName: 'chemist.xlsx' });
    expect(exportChemistMastersToExcelMock).toHaveBeenCalledWith([{ id: 3 }]);
    expect(handler.isEmptyCheck([])).toBe(true);
    expect(handler.isEmptyCheck([{ id: 3 }])).toBe(false);

    await expect(
      handler.getRecordCount('u@test.com', { d: 4 }, 'ASM', { asm: ['4'] })
    ).resolves.toBe(55);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { d: 4 },
      'ASM',
      { asm: ['4'] },
      expect.objectContaining({
        tableName: 'mv_chemist_masters',
        positionColumn: 'emp_position_code',
        reportName: 'Chemist Masters Report',
      })
    );
  });

  test('rcpa handler delegates fetch/export, ignores month filters in record count, and empty check works', async () => {
    const {
      getHandler,
      fetchRcpaRowsMock,
      exportRcpaReportToExcelMock,
      fetchMvReportRowCountMock,
    } = await setupAllHandlerMocks();
    const handler = getHandler('rcpa');

    fetchRcpaRowsMock.mockResolvedValueOnce([{ id: 4 }]);
    exportRcpaReportToExcelMock.mockResolvedValueOnce({ fileName: 'rcpa.xlsx' });
    fetchMvReportRowCountMock.mockResolvedValueOnce(66);

    await expect(handler.fetchData('u@test.com', { e: 5 }, 'TM', { tm: ['5'] })).resolves.toEqual([
      { id: 4 },
    ]);
    expect(fetchRcpaRowsMock).toHaveBeenCalledWith('u@test.com', { e: 5 }, 'TM', { tm: ['5'] });

    await expect(handler.exportToExcel([{ id: 4 }], null, null, { role: 'ADMIN' })).resolves.toEqual({
      fileName: 'rcpa.xlsx',
    });
    expect(exportRcpaReportToExcelMock).toHaveBeenCalledWith([{ id: 4 }]);
    expect(handler.isEmptyCheck(undefined)).toBe(true);
    expect(handler.isEmptyCheck([{ id: 4 }])).toBe(false);

    const filters = { month: '2025-01', MONTH: '2025-02', other: 'keep' };
    await expect(handler.getRecordCount('u@test.com', filters, 'ASM', { asm: ['6'] })).resolves.toBe(
      66
    );
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      { other: 'keep' },
      'ASM',
      { asm: ['6'] },
      expect.objectContaining({
        tableName: 'mv_rcpa_report_s3',
        positionColumn: 'tm_position',
        reportName: 'RCPA Report',
      })
    );
  });

  test('rcpa getRecordCount handles undefined filters by passing an empty object', async () => {
    const { getHandler, fetchMvReportRowCountMock } = await setupAllHandlerMocks();
    const handler = getHandler('rcpa');

    fetchMvReportRowCountMock.mockResolvedValueOnce(5);

    await expect(handler.getRecordCount('u@test.com', undefined, 'TM', {})).resolves.toBe(5);
    expect(fetchMvReportRowCountMock).toHaveBeenCalledWith(
      'u@test.com',
      {},
      'TM',
      {},
      expect.objectContaining({
        tableName: 'mv_rcpa_report_s3',
      })
    );
  });
});
