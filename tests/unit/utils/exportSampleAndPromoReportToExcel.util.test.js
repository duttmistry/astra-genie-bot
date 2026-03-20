import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportSampleAndPromoReportToExcel.util.js';

describe('exportSampleAndPromoReportToExcel.util', () => {
  let exportSingleSheetReportToExcelMock;
  let formatDateDDMMMYYSingleDigitDateMock;
  let formatDateOrDateTimeIndianMock;

  const importModule = async () => {
    jest.resetModules();

    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: 'exports/Sample_And_Promo_Report.xlsx',
      fileName: 'Sample_And_Promo_Report.xlsx',
    });

    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `formatted:${String(value)}`);
    formatDateOrDateTimeIndianMock = jest.fn();

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
      formatDateOrDateTimeIndian: formatDateOrDateTimeIndianMock,
    }));

    const mod = await import(MODULE_PATH);
    return mod;
  };

  test('throws when rows is not an array', async () => {
    const { exportSampleAndPromoReportToExcel } = await importModule();

    await expect(exportSampleAndPromoReportToExcel(null)).rejects.toThrow(
      'Invalid data supplied for Sample and Promo Excel export'
    );
  });

  test('delegates to exportSingleSheetReportToExcel with proper mapping', async () => {
    const { exportSampleAndPromoReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-03',
      tm_position_id: 1,
      tm_position_name: 'TM POS',
      tm_id: 'T1',
      tm_desc: 'TM Name',
      division_code: 'D1',
      division_name: 'Division',
      tm_hq_name: 'HQ',
      asm_position_id: 'ASM_POS',
      asm_position_name: 'ASM POS',
      asm_name: 'ASM Name',
      rsm_position_id: 'RSM_POS',
      rsm_position_name: 'RSM POS',
      rsm_name: 'RSM Name',
      sm_position_id: 'SM_POS',
      sm_position_name: 'SM POS',
      sm_name: 'SM Name',
      customer_oce_id: 'OCE1',
      customer_id: 'C1',
      customer_desc: 'Doctor Name',
      customer_type: 'Doctor',
      customer_classification: 'A',
      customer_speciality: 'Spec',
      customer_segment: 'Seg',
      customer_tagging: 'TAG',
      SUPER_CORE_PLUS_FLAG: 'Y',
      SUPER_CORE_FLAG: 'N',
      DIGICX_FLAG: 'Y',
      MEDVOL_FLAG: 'N',
      PV_ADDITION_FLAG: 'Y',
      PV_FREQUENCY_FLAG: 'N',
      DIV_SUPER_CORE_FLAG: 'Y',
      DIV_SUPER_CORE_STAR_FLAG: 'N',
      DSC_REGAIN_FLAG: 'Y',
      SOG_FLAG: 'N',
      SOG_HVI_FLAG: 'Y',
      READY_KARE_FLAG: 'N',
      ASM_FOCUSED_FLAG: 'Y',
      RSM_FOCUSED_FLAG: 'N',
      ASM_TOP_50_FLAG: 'Y',
      RSM_TOP_50_FLAG: 'N',
      TM_TOP_30_FLAG: 'Y',
      CRM_DOC_FLAG: 'Y',
      ASM_TOP_N_FLAG: 'Y',
      AOP_FLAG: 'Y',
      customer_category: 'Cat',
      product_type: 'SAMPLE',
      product_name: 'Prod',
      quantity: 5,
    };

    const result = await exportSampleAndPromoReportToExcel([sourceRow]);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];

    expect(callArgs.fileNameSuffix).toBe('Sample_And_Promo_Report');
    expect(callArgs.sheetName).toBe('Sample & Promo');
    expect(Array.isArray(callArgs.columns)).toBe(true);
    expect(callArgs.columns.length).toBeGreaterThan(0);

    const mapped = callArgs.mapRow(sourceRow);

    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.time_key);
    expect(mapped.time_key).toBe('formatted:2026-01-03');
    expect(mapped.tm_position_id).toBe(sourceRow.tm_position_id);
    expect(mapped.tm_position_name).toBe(sourceRow.tm_position_name);
    expect(mapped.tm_hq_name).toBe(sourceRow.tm_hq_name);
    expect(mapped.product_type).toBe(sourceRow.product_type);
    expect(mapped.quantity).toBe(sourceRow.quantity);

    expect(result).toEqual({
      filePath: 'exports/Sample_And_Promo_Report.xlsx',
      fileName: 'Sample_And_Promo_Report.xlsx',
    });
  });

  test('mapRow maps vertical from row (lowercase and uppercase) when present', async () => {
    const { exportSampleAndPromoReportToExcel } = await importModule();

    const sourceRowWithVertical = {
      time_key: '2026-01-03',
      division_code: 'D1',
      division_name: 'Division',
      vertical: 'ACUTE',
      tm_hq_name: 'HQ',
    };

    await exportSampleAndPromoReportToExcel([sourceRowWithVertical]);

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow(sourceRowWithVertical);
    expect(mapped.vertical).toBe('ACUTE');

    const sourceRowWithUppercase = {
      ...sourceRowWithVertical,
      vertical: undefined,
      VERTICAL: 'CHRONIC',
    };
    const mappedUppercase = callArgs.mapRow(sourceRowWithUppercase);
    expect(mappedUppercase.vertical).toBe('CHRONIC');
  });

  test('applies defaults for product_type and quantity when absent', async () => {
    const { exportSampleAndPromoReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-03',
      division_code: 'D1',
      division_name: 'Division',
      tm_hq_name: 'HQ Name',
    };

    await exportSampleAndPromoReportToExcel([sourceRow]);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow(sourceRow);

    expect(mapped.product_type).toBe('NA');
    expect(mapped.quantity).toBe(0);
    expect(mapped.tm_hq_id).toBe('HQ Name');
    expect(mapped.tm_hq_name).toBe('HQ Name');
  });

  test('supports default empty rows input and null-falls mapped fields', async () => {
    const { exportSampleAndPromoReportToExcel } = await importModule();

    await exportSampleAndPromoReportToExcel();
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow({});

    expect(callArgs.rows).toEqual([]);
    expect(mapped.division_code).toBeNull();
    expect(mapped.division_name).toBeNull();
    expect(mapped.vertical).toBeNull();
  });
});
