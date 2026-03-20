import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportChemistMastersToExcel.util.js';

describe('exportChemistMastersToExcel.util', () => {
  let exportSingleSheetReportToExcelMock;
  let formatDateDDMMMYYSingleDigitDateMock;

  const importModule = async () => {
    jest.resetModules();

    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: 'exports/Chemist_Masters_Report.xlsx',
      fileName: 'Chemist_Masters_Report.xlsx',
    });
    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `formatted:${value}`);

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));
    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
    }));

    return import(MODULE_PATH);
  };

  test('throws when rows is not an array', async () => {
    const { exportChemistMastersToExcel } = await importModule();

    await expect(exportChemistMastersToExcel('bad')).rejects.toThrow(
      'Invalid data supplied for Chemist Masters Excel export'
    );
  });

  test('maps row values and delegates to single-sheet export', async () => {
    const { exportChemistMastersToExcel } = await importModule();
    const rows = [
      {
        emp_division: 'DIV1',
        employee_cd: 'E1',
        employee_name: 'User',
        emp_position_code: 'P1',
        emp_position: 'TM',
        emp_hq_id: 'HQ1',
        emp_hq_name: 'HQ',
        address: 'Address',
        asm_emp_name: 'ASM',
        asm_alignment_id: 'A1',
        asm_alignment_name: 'ASM POS',
        rsm_emp_name: 'RSM',
        rsm_alignment_id: 'R1',
        rsm_alignment_name: 'RSM POS',
        chemist_id: 'CH1',
        chemist_name: 'Chemist',
        email: 'chemist@test.com',
        phone_number: '999',
        city: 'Mumbai',
        state: 'MH',
        postal_code: '400001',
        time_key: '2026-03-01',
      },
      {},
    ];

    const result = await exportChemistMastersToExcel(rows);

    const callArg = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(callArg).toMatchObject({
      rows,
      validationErrorMessage: 'Invalid data supplied for Chemist Masters Excel export',
      fileNameSuffix: 'Chemist_Masters_Report',
      sheetName: 'Chemist Masters',
    });

    const mapped = callArg.mapRow(rows[0]);
    expect(mapped).toEqual({
      emp_division: 'DIV1',
      employee_cd: 'E1',
      employee_name: 'User',
      emp_position_code: 'P1',
      emp_position: 'TM',
      emp_hq_id: 'HQ1',
      emp_hq_name: 'HQ',
      address: 'Address',
      asm_emp_name: 'ASM',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM POS',
      rsm_emp_name: 'RSM',
      rsm_alignment_id: 'R1',
      rsm_alignment_name: 'RSM POS',
      chemist_id: 'CH1',
      chemist_name: 'Chemist',
      email: 'chemist@test.com',
      phone_number: '999',
      city: 'Mumbai',
      state: 'MH',
      postal_code: '400001',
      time_key: 'formatted:2026-03-01',
    });

    const mappedEmpty = callArg.mapRow(rows[1]);
    expect(mappedEmpty.emp_division).toBeNull();
    expect(mappedEmpty.time_key).toBe('formatted:null');
    expect(result.fileName).toBe('Chemist_Masters_Report.xlsx');
  });

  test('uses the default empty rows value when rows is omitted', async () => {
    const { exportChemistMastersToExcel } = await importModule();

    await exportChemistMastersToExcel();

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [],
      })
    );
  });
});
