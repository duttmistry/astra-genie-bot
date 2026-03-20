import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportRcpaReportToExcel.util.js';

describe('exportRcpaReportToExcel.util', () => {
  let formatDateDDMMMYYSingleDigitDateMock;
  let exportSingleSheetReportToExcelMock;

  const importModule = async () => {
    jest.resetModules();
    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `fmt:${value}`);
    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: '/tmp/rcpa.xlsx',
      fileName: 'rcpa.xlsx',
    });

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateTimeYYYYMMDDHHmmss: jest.fn(),
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
    }));
    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    return import(MODULE_PATH);
  };

  test('maps rows and delegates to single sheet exporter with default xlsx', async () => {
    const { exportRcpaReportToExcel } = await importModule();

    const result = await exportRcpaReportToExcel([
      {
        time_key: '2025-03-10',
        tm_id: 'TM1',
        customer_name: 'Dr A',
        customer_category: 'A',
        drl_rcpa: 10,
      },
    ]);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const args = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(args.validationErrorMessage).toBe('Invalid data supplied for RCPA Report export');
    expect(args.fileNameSuffix).toBe('RCPA_Report');
    expect(args.sheetName).toBe('RCPA Report');
    expect(args.exportFormat).toBe('xlsx');
    expect(args.columns.length).toBeGreaterThan(10);
    expect(args.mapRow({
      time_key: '2025-03-10',
      tm_id: 'TM1',
      customer_name: 'Dr A',
      customer_category: 'A',
      drl_rcpa: 10,
    })).toEqual(expect.objectContaining({
      time_key: 'fmt:2025-03-10',
      tm_id: 'TM1',
      customer_name: 'Dr A',
      customer_category: 'A',
      drl_rcpa: 10,
      tm_desc: null,
    }));
    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith('2025-03-10');
    expect(result).toEqual({ filePath: '/tmp/rcpa.xlsx', fileName: 'rcpa.xlsx' });
  });

  test('passes csv format and null-falls fields', async () => {
    const { exportRcpaReportToExcel } = await importModule();

    await exportRcpaReportToExcel([{}], { exportFormat: 'csv' });

    const args = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(args.exportFormat).toBe('csv');
    expect(args.mapRow({})).toEqual(expect.objectContaining({
      time_key: 'fmt:null',
      tm_id: null,
      comp_rcpa_val: null,
    }));
  });
});
