import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportCampaignDetailReportToExcel.util.js';

describe('exportCampaignDetailReportToExcel.util', () => {
  let exportSingleSheetReportToExcelMock;
  let formatDateDDMMMYYSingleDigitDateMock;
  let formatDateOrDateTimeIndianMock;

  const importModule = async () => {
    jest.resetModules();

    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: 'exports/Campaign_Detail_Report.xlsx',
      fileName: 'Campaign_Detail_Report.xlsx',
    });
    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `date:${value}`);
    formatDateOrDateTimeIndianMock = jest.fn((value) => `datetime:${value}`);

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));
    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
      formatDateOrDateTimeIndian: formatDateOrDateTimeIndianMock,
    }));

    return import(MODULE_PATH);
  };

  test('throws when rows is not an array', async () => {
    const { exportCampaignDetailReportToExcel } = await importModule();

    await expect(exportCampaignDetailReportToExcel(null)).rejects.toThrow(
      'Invalid data supplied for Campaign Detail Excel export'
    );
  });

  test('delegates to single-sheet export with mapped values and null fallbacks', async () => {
    const { exportCampaignDetailReportToExcel } = await importModule();
    const rows = [
      {
        time_key: '2026-03-01',
        tm_position_id: 'TM1',
        tm_position_code: 'POS1',
        tm_id: 'E1',
        tm_desc: 'TM Name',
        division_code: 'D1',
        division_name: 'Division 1',
        tm_hq_id: 'HQ1',
        tm_hq_name: 'HQ Name',
        asm_position_id: 'A1',
        asm_position_name: 'ASM Position',
        asm: 'ASM Name',
        rsm_position_id: 'R1',
        rsm_position_name: 'RSM Position',
        rsm: 'RSM Name',
        sm_position_id: 'S1',
        sm_position_name: 'SM Position',
        sm: 'SM Name',
        customer_oce_id: 'O1',
        customer_id: 'C1',
        customer_name: 'Doctor',
        customer_speciality: 'Cardio',
        customer_classification: 'A',
        customer_tagging: 'Tag',
        campaign_name: 'Campaign',
        campaign_activity_date: '2026-03-02T10:00:00Z',
        doctor_category: 'Core',
        month_period: 'Mar',
        call_event_time_slot: 'Morning',
        vertical: 'Acute',
      },
      {},
    ];

    const result = await exportCampaignDetailReportToExcel(rows);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArg = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(callArg).toMatchObject({
      rows,
      validationErrorMessage: 'Invalid data supplied for Campaign Detail Excel export',
      fileNameSuffix: 'Campaign_Detail_Report',
      sheetName: 'Campaign Detail',
    });
    expect(callArg.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ header: 'TimeKey', key: 'time_key' }),
        expect.objectContaining({ header: 'Campaign Activity Date', key: 'campaign_activity_date' }),
      ])
    );

    const mapped = callArg.mapRow(rows[0]);
    expect(mapped).toEqual({
      time_key: 'date:2026-03-01',
      tm_position_id: 'TM1',
      tm_position_code: 'POS1',
      tm_id: 'E1',
      tm_desc: 'TM Name',
      division_code: 'D1',
      division_name: 'Division 1',
      tm_hq_id: 'HQ1',
      tm_hq_name: 'HQ Name',
      asm_position_id: 'A1',
      asm_position_name: 'ASM Position',
      asm: 'ASM Name',
      rsm_position_id: 'R1',
      rsm_position_name: 'RSM Position',
      rsm: 'RSM Name',
      sm_position_id: 'S1',
      sm_position_name: 'SM Position',
      sm: 'SM Name',
      customer_oce_id: 'O1',
      customer_id: 'C1',
      customer_name: 'Doctor',
      customer_speciality: 'Cardio',
      customer_classification: 'A',
      customer_tagging: 'Tag',
      campaign_name: 'Campaign',
      campaign_activity_date: 'datetime:2026-03-02T10:00:00Z',
      doctor_category: 'Core',
      month_period: 'Mar',
      call_event_time_slot: 'Morning',
      vertical: 'Acute',
    });

    const mappedEmpty = callArg.mapRow(rows[1]);
    expect(mappedEmpty.time_key).toBe('date:null');
    expect(mappedEmpty.campaign_activity_date).toBe('datetime:null');
    expect(mappedEmpty.tm_position_id).toBeNull();
    expect(mappedEmpty.vertical).toBeNull();
    expect(result).toEqual({
      filePath: 'exports/Campaign_Detail_Report.xlsx',
      fileName: 'Campaign_Detail_Report.xlsx',
    });
  });

  test('uses the default empty rows value when rows is omitted', async () => {
    const { exportCampaignDetailReportToExcel } = await importModule();

    await exportCampaignDetailReportToExcel();

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [],
      })
    );
  });
});
