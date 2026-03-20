import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportCallAndRcpaStatusReportToExcel.util.js';

describe('exportCallAndRcpaStatusReportToExcel.util', () => {
  let exportSingleSheetReportToExcelMock;
  let formatDateDDMMMYYSingleDigitDateMock;
  let formatDateOrDateTimeIndianMock;

  const importModule = async () => {
    jest.resetModules();

    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: 'exports/Call_And_RCPA_Status_Report.xlsx',
      fileName: 'Call_And_RCPA_Status_Report.xlsx',
    });

    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `formatted:${String(value)}`);
    formatDateOrDateTimeIndianMock = jest.fn();

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
      formatDateOrDateTimeIndian: formatDateOrDateTimeIndianMock,
      formatDateTimeYYYYMMDDHHmmss: jest.fn((v) => (v != null ? String(v) : v)),
    }));

    const mod = await import(MODULE_PATH);
    return mod;
  };

  test('delegates rows and column definitions to exportSingleSheetReportToExcel with correct mapping', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-01',
      emp_position_cd: 123,
      employee_cd: 'E1',
      employee_name: 'TM Name',
      division_code: 'D1',
      emp_division: 'Division',
      vertical: 'ACUTE',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'ASM_POS',
      asm_alignment_name: 'ASM POS NAME',
      asm_emp_code: 'ASM1',
      asm_emp_name: 'ASM Name',
      sm_alignment_id: 'SM_POS',
      sm_alignment_name: 'SM POS NAME',
      sm_emp_code: 'SM1',
      sm_emp_name: 'SM Name',
      drl_customer_oce_id: 'OCE1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doctor',
      classification_type: 'A',
      speciality_code: 'SPEC',
      doc_tagging: 'TAG',
      asm_focused_doctor: 'Y',
      rsm_focused_doctor: 'N',
      crm_doc_flag: 'Y',
      digicx_flag: 'N',
      medvol_flag: 'Y',
      super_core_plus_flag: 'Y',
      super_core_flag: 'N',
      pv_addition_flag: 'Y',
      pv_frequency_flag: 'N',
      div_super_core_flag: 'Y',
      div_super_core_star_flag: 'N',
      dsc_regain_flag: 'Y',
      sog_flag: 'N',
      sog_hvi_flag: 'Y',
      ready_kare_flag: 'N',
      asm_top_50_flag: 'Y',
      rsm_top_50_flag: 'N',
      tm_top_30_flag: 'Y',
      asm_top_n_flag: 'Y',
      aop_flag: 'Y',
      gsped_doc_rcpaed: 'Y',
      cis_score: 10,
      physical_visit_made: 5,
      digital_visit_made: 2,
      number_of_quickbytes: 1,
      rcpa_flag: 'Y',
      latest_rcpa_date: '2026-01-10',
      mth_brand_rcpaed: 'M',
      qtr_brand_rcpaed: 'Q',
      number_rcpaed: 3,
      drl_rcpa: 100,
      comp_brand_count: 2,
      comp_rcpa: 50,
      mrk_potential: 200,
      drl_target: 150,
      pob_quantity: 20,
      pob_order_value: 300,
      asm_jcc: 'Y',
      asm_jcc_qtr: 'N',
      rsm_jcc: 'Y',
      rsm_jcc_qtr: 'N',
      sm_jcc: 'Y',
      nsm_jcc: 'N',
      dh_jcc: 'Y',
      vh_jcc: 'N',
    };

    const result = await exportCallAndRcpaStatusReportToExcel([sourceRow]);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];

    expect(callArgs.fileNameSuffix).toBe('Call_And_RCPA_Status_Report');
    expect(callArgs.sheetName).toBe('Call and RCPA Status');
    expect(callArgs.csvName).toBe('Call And RCPA Report');
    expect(Array.isArray(callArgs.columns)).toBe(true);
    expect(callArgs.columns.length).toBeGreaterThan(0);

    const mapped = callArgs.mapRow(sourceRow);

    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.time_key);
    expect(mapped.time_key).toBe('formatted:2026-01-01');
    expect(mapped.tm_position_id).toBe(sourceRow.emp_position_cd);
    expect(mapped.tm_id).toBe(sourceRow.employee_cd);
    expect(mapped.tm_desc).toBe(sourceRow.employee_name);
    expect(mapped.division_id).toBe(sourceRow.division_code);
    expect(mapped.vertical).toBe(sourceRow.vertical);
    expect(mapped.customer_oce_id).toBe(sourceRow.drl_customer_oce_id);
    expect(mapped.customer_id).toBe(sourceRow.cegedim_customer_id);
    expect(mapped.customer_name).toBe(sourceRow.doctor_name);
    expect(mapped.asm_jcc_month).toBe(1);
    expect(mapped.asm_jcc_quarter).toBe(0);

    expect(result).toEqual({
      filePath: 'exports/Call_And_RCPA_Status_Report.xlsx',
      fileName: 'Call_And_RCPA_Status_Report.xlsx',
    });
  });

  test('maps vertical from row.vertical or row.VERTICAL', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-01',
      division_code: 'D1',
      emp_division: 'Division',
      vertical: 'ACUTE',
      emp_position_cd: 123,
      employee_cd: 'E1',
      employee_name: 'TM',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_code: 'ASM1',
      asm_emp_name: 'ASM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_code: 'SM1',
      sm_emp_name: 'SM Name',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_code: 'SPEC',
      doc_tagging: 'TAG',
      pob_quantity: 0,
      pob_order_value: 0,
    };

    await exportCallAndRcpaStatusReportToExcel([sourceRow]);

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const verticalColumn = callArgs.columns.find((c) => c.key === 'vertical');
    expect(verticalColumn).toBeUndefined();

    const mapped = callArgs.mapRow(sourceRow);
    expect(mapped.vertical).toBe('ACUTE');

    const rowWithUppercase = { ...sourceRow, vertical: undefined, VERTICAL: 'CHRONIC' };
    const mappedUppercase = callArgs.mapRow(rowWithUppercase);
    expect(mappedUppercase.vertical).toBe('CHRONIC');
  });

  test('maps fallback fields and default numeric values', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-02-01',
      emp_position_cd: 1,
      employee_cd: 'E1',
      employee_name: 'TM',
      division_code: 'D1',
      emp_division: 'Division',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_code: 'ASM1',
      asm_emp_name: 'ASM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_code: 'SM1',
      sm_emp_name: 'SM Name',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_code: 'SPEC',
      doc_tagging: 'DOC_TAG',
      gsp_doc_rcpaed_flag: 'Y',
      rcpa_flag_mth: 'MONTHLY',
      asm_jcc: 'N',
      asm_jcc_qtr: 'Y',
      rsm_jcc: 'N',
      rsm_jcc_qtr: 'Y',
      sm_jcc: 'N',
      nsm_jcc: 'Y',
      dh_jcc: 'N',
      vh_jcc: 'Y',
    };

    await exportCallAndRcpaStatusReportToExcel([sourceRow]);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow(sourceRow);

    expect(mapped.customer_tagging).toBe('DOC_TAG');
    expect(mapped.gsped_doc_rcpaed).toBe('Y');
    expect(mapped.rcpa_status_month).toBe('MONTHLY');
    expect(mapped.physical_calls).toBe(0);
    expect(mapped.digital_calls).toBe(0);
    expect(mapped.quick_bytes).toBe(0);
    expect(mapped.number_rcpaed).toBeUndefined();
    expect(mapped.drl_brands_rcpaed).toBe(0);
    expect(mapped.asm_jcc_month).toBe(0);
    expect(mapped.asm_jcc_quarter).toBe(1);
    expect(mapped.rsm_jcc_month).toBe(0);
    expect(mapped.rsm_jcc_quarter).toBe(1);
    expect(mapped.sm_jcc).toBe(0);
    expect(mapped.nsm_jcc).toBe(1);
    expect(mapped.dh_jcc).toBe(0);
    expect(mapped.vh_jcc).toBe(1);
  });

  test('passes exportFormat xlsx when options not provided (default)', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    const rows = [
      {
        time_key: '2026-01-01',
        emp_position_cd: 1,
        employee_cd: 'E1',
        employee_name: 'TM',
        division_code: 'D1',
        emp_division: 'Div',
        emp_hq_name: 'HQ',
        asm_alignment_id: 'A1',
        asm_alignment_name: 'ASM',
        asm_emp_code: 'ASM1',
        asm_emp_name: 'ASM Name',
        sm_alignment_id: 'S1',
        sm_alignment_name: 'SM',
        sm_emp_code: 'SM1',
        sm_emp_name: 'SM Name',
        drl_customer_oce_id: 'O1',
        cegedim_customer_id: 'C1',
        doctor_name: 'Doc',
        classification_type: 'A',
        speciality_code: 'SPEC',
        doc_tagging: 'TAG',
      },
    ];

    await exportCallAndRcpaStatusReportToExcel(rows);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(callArgs.exportFormat).toBe('xlsx');
  });

  test('passes exportFormat csv when options.exportFormat is csv', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    exportSingleSheetReportToExcelMock.mockResolvedValueOnce({
      filePath: 'exports/Call_And_RCPA_Status_Report.csv',
      fileName: 'Call_And_RCPA_Status_Report.csv',
    });

    const rows = [
      {
        time_key: '2026-01-01',
        emp_position_cd: 1,
        employee_cd: 'E1',
        employee_name: 'TM',
        division_code: 'D1',
        emp_division: 'Div',
        emp_hq_name: 'HQ',
        asm_alignment_id: 'A1',
        asm_alignment_name: 'ASM',
        asm_emp_code: 'ASM1',
        asm_emp_name: 'ASM Name',
        sm_alignment_id: 'S1',
        sm_alignment_name: 'SM',
        sm_emp_code: 'SM1',
        sm_emp_name: 'SM Name',
        drl_customer_oce_id: 'O1',
        cegedim_customer_id: 'C1',
        doctor_name: 'Doc',
        classification_type: 'A',
        speciality_code: 'SPEC',
        doc_tagging: 'TAG',
      },
    ];

    const result = await exportCallAndRcpaStatusReportToExcel(rows, {
      exportFormat: 'csv',
    });

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(callArgs.exportFormat).toBe('csv');
    expect(callArgs.csvName).toBe('Call And RCPA Report');
    expect(result.fileName).toBe('Call_And_RCPA_Status_Report.csv');
  });

  test('passes exportFormat xlsx when options.exportFormat is xlsx', async () => {
    const { exportCallAndRcpaStatusReportToExcel } = await importModule();

    const rows = [
      {
        time_key: '2026-01-01',
        emp_position_cd: 1,
        employee_cd: 'E1',
        employee_name: 'TM',
        division_code: 'D1',
        emp_division: 'Div',
        emp_hq_name: 'HQ',
        asm_alignment_id: 'A1',
        asm_alignment_name: 'ASM',
        asm_emp_code: 'ASM1',
        asm_emp_name: 'ASM Name',
        sm_alignment_id: 'S1',
        sm_alignment_name: 'SM',
        sm_emp_code: 'SM1',
        sm_emp_name: 'SM Name',
        drl_customer_oce_id: 'O1',
        cegedim_customer_id: 'C1',
        doctor_name: 'Doc',
        classification_type: 'A',
        speciality_code: 'SPEC',
        doc_tagging: 'TAG',
      },
    ];

    await exportCallAndRcpaStatusReportToExcel(rows, { exportFormat: 'xlsx' });

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    expect(callArgs.exportFormat).toBe('xlsx');
  });
});
