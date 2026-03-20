import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/exportDailyCallDetailReportToExcel.util.js';

describe('exportDailyCallDetailReportToExcel.util', () => {
  let exportSingleSheetReportToExcelMock;
  let formatDateDDMMMYYSingleDigitDateMock;

  const importModule = async () => {
    jest.resetModules();

    exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: 'exports/Daily_Call_Detail_Report.xlsx',
      fileName: 'Daily_Call_Detail_Report.xlsx',
    });

    formatDateDDMMMYYSingleDigitDateMock = jest.fn((value) => `formatted:${String(value)}`);

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    const toSafeStringMock = (value) => {
      if (value == null) return value;
      if (typeof value === 'string') return value;
      try {
        return String(value);
      } catch {
        return value;
      }
    };
    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      formatDateDDMMMYYSingleDigitDate: formatDateDDMMMYYSingleDigitDateMock,
      toSafeString: toSafeStringMock,
    }));

    const mod = await import(MODULE_PATH);
    return mod;
  };

  test('throws when rows is not an array', async () => {
    const { exportDailyCallDetailReportToExcel } = await importModule();

    await expect(exportDailyCallDetailReportToExcel(null)).rejects.toThrow(
      'Invalid data supplied for Daily Call Detail Excel export'
    );
  });

  test('delegates to exportSingleSheetReportToExcel with proper mapping', async () => {
    const { exportDailyCallDetailReportToExcel } = await importModule();

    const sourceRow = {
      TIME_KEY: '2026-01-02',
      EMP_POSITION_CODE: 10,
      EMP_POSITION: 'TM POS',
      EMPLOYEE_CD: 'T1',
      EMPLOYEE_NAME: 'TM Name',
      DIVISION_CODE: 'D1',
      EMP_DIVISION: 'Division',
      EMP_HQ_ID: 'HQ1',
      EMP_HQ_NAME: 'HQ Name',
      ASM_ALIGNMENT_ID: 'ASM_POS',
      ASM_ALIGNMENT_NAME: 'ASM POS',
      ASM_EMP_NAME: 'ASM Name',
      RSM_ALIGNMENT_ID: 'RSM_POS',
      RSM_ALIGNMENT_NAME: 'RSM POS',
      RSM_EMP_NAME: 'RSM Name',
      SM_ALIGNMENT_ID: 'SM_POS',
      SM_ALIGNMENT_NAME: 'SM POS',
      SM_EMP_NAME: 'SM Name',
      CUSTOMER_TYPE: 'Doctor',
      DRL_CUSTOMER_OCE_ID: 'OCE1',
      CEGEDIM_CUSTOMER_ID: 'C1',
      DOCTOR_NAME: 'Doctor Name',
      CLASSIFICATION_TYPE: 'A',
      SPECIALITY_DESC: 'Spec',
      DOCTOR_TAGGING: 'TAG',
      DOCTOR_CATEGORY: 'Cat',
      CEGEDIM_EVENT_ID: 'EV1',
      EVENT_DATE: '2026-01-02',
      CALL_EVENT_TIME: '10:00',
      CALL_EVENT_TIME_CATEGORY_DESC: 'Morning',
      CALL_SUBMIT_DATE: '2026-01-02',
      E_DETAIL_FLG: 'Y',
      RSM_FOCUSED_FLAG: 'Y',
      ASM_FOCUSED_FLAG: 'N',
      DIGICX_FLAG: 'Y',
      MEDVOL_FLAG: 'N',
      SUPER_CORE_PLUS_FLAG: 'Y',
      SUPER_CORE_FLAG: 'N',
      PV_ADDITION_FLAG: 'Y',
      PV_FREQUENCY_FLAG: 'N',
      DIV_SUPER_CORE_FLAG: 'Y',
      DIV_SUPER_CORE_STAR_FLAG: 'N',
      DSC_REGAIN_FLAG: 'Y',
      SOG_FLAG: 'N',
      SOG_HVI_FLAG: 'Y',
      READY_KARE_FLAG: 'N',
      ASM_TOP_50_FLAG: 'Y',
      RSM_TOP_50_FLAG: 'N',
      TM_TOP_30_FLAG: 'Y',
      CRM_DOC_FLAG: 'Y',
      ASM_TOP_N_FLAG: 'Y',
      AOP_FLAG: 'Y',
      JCC_FLG: 'Y',
      JCC_NAME_ASM: 'ASM JCC',
      JCC_NAME_RSM: 'RSM JCC',
      JCC_NAME_SM: 'SM JCC',
      JCC_NAME_NSM: 'NSM JCC',
      JCC_NAME_DH: 'DH JCC',
      JCC_NAME_VH: 'VH JCC',
      POB_UNITS: 5,
      POB_VALUE: 100,
      POB_ORDERS: 2,
      VERTICAL: 'ACUTE',
    };

    const result = await exportDailyCallDetailReportToExcel([sourceRow]);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];

    expect(callArgs.fileNameSuffix).toBe('Daily_Call_Detail_Report');
    expect(callArgs.sheetName).toBe('Daily Call Detail');
    expect(Array.isArray(callArgs.columns)).toBe(true);
    expect(callArgs.columns.length).toBeGreaterThan(0);

    const mapped = callArgs.mapRow(sourceRow);

    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(
      sourceRow.TIME_KEY ?? sourceRow.time_key
    );
    expect(mapped.time_key).toBe('formatted:2026-01-02');

    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.EVENT_DATE);
    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.CALL_SUBMIT_DATE);
    expect(mapped.event_date).toBe('formatted:2026-01-02');
    expect(mapped.call_submit_date).toBe('formatted:2026-01-02');

    expect(mapped.tm_position_id).toBe(sourceRow.EMP_POSITION_CODE);
    expect(mapped.tm_position_name).toBe(sourceRow.EMP_POSITION);
    expect(mapped.customer_type).toBe(sourceRow.CUSTOMER_TYPE);
    expect(mapped.customer_oce_id).toBe(sourceRow.DRL_CUSTOMER_OCE_ID);
    expect(mapped.cegedim_event_id).toBe('EV1');
    expect(typeof mapped.cegedim_event_id).toBe('string');
    expect(mapped.jcc_flg).toBe(sourceRow.JCC_FLG);
    expect(mapped.jcc_name_asm).toBe('Y');
    expect(mapped.jcc_name_rsm).toBe('Y');
    expect(mapped.jcc_name_sm).toBe('Y');
    expect(mapped.jcc_name_nsm).toBe('Y');
    expect(mapped.jcc_name_dh).toBe('Y');
    expect(mapped.jcc_name_vh).toBe('Y');
    expect(mapped.pob_units).toBe(sourceRow.POB_UNITS);
    expect(mapped.pob_value).toBe(sourceRow.POB_VALUE);
    expect(mapped.pob_orders).toBe(sourceRow.POB_ORDERS);
    expect(mapped.vertical).toBe(sourceRow.VERTICAL);

    expect(result).toEqual({
      filePath: 'exports/Daily_Call_Detail_Report.xlsx',
      fileName: 'Daily_Call_Detail_Report.xlsx',
    });
  });

  test('mapRow uses lowercase event_date and call_submit_date when uppercase absent', async () => {
    const { exportDailyCallDetailReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-03-15',
      event_date: '2026-03-10',
      call_submit_date: '2026-03-12',
      emp_position_code: 1,
      emp_position: 'POS',
      employee_cd: 'E1',
      employee_name: 'TM',
      division_code: 'D1',
      emp_division: 'Div',
      emp_hq_id: 'HQ1',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_name: 'ASM Name',
      rsm_alignment_id: 'R1',
      rsm_alignment_name: 'RSM',
      rsm_emp_name: 'RSM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_name: 'SM Name',
      customer_type: 'T',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_desc: 'S',
      doctor_tagging: 'TAG',
      doctor_category: 'Cat',
      cegedim_event_id: 'EV1',
      call_event_time: '09:00',
      call_event_time_category_desc: 'AM',
      e_detail_flg: 'Y',
      rsm_focused_flag: 'N',
      asm_focused_flag: 'Y',
      digicx_flag: 'N',
      medvol_flag: 'Y',
      super_core_plus_flag: 'Y',
      super_core_flag: 'N',
      pv_addition_flag: 'N',
      pv_frequency_flag: 'Y',
      div_super_core_flag: 'N',
      div_super_core_star_flag: 'Y',
      dsc_regain_flag: 'N',
      sog_flag: 'Y',
      sog_hvi_flag: 'N',
      ready_kare_flag: 'Y',
      asm_top_50_flag: 'N',
      rsm_top_50_flag: 'Y',
      tm_top_30_flag: 'N',
      crm_doc_flag: 'Y',
      asm_top_n_flag: 'N',
      aop_flag: 'Y',
      jcc_flg: 'N',
      jcc_name_asm: 'A',
      jcc_name_rsm: 'R',
      jcc_name_sm: 'S',
      jcc_name_nsm: 'N',
      jcc_name_dh: 'D',
      jcc_name_vh: 'V',
      pob_units: 1,
      pob_value: 10,
      pob_orders: 2,
    };

    await exportDailyCallDetailReportToExcel([sourceRow]);

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    callArgs.mapRow(sourceRow);

    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.event_date);
    expect(formatDateDDMMMYYSingleDigitDateMock).toHaveBeenCalledWith(sourceRow.call_submit_date);

    const mapped = callArgs.mapRow(sourceRow);
    expect(mapped.jcc_name_asm).toBe('Y');
    expect(mapped.jcc_name_rsm).toBe('Y');
    expect(mapped.jcc_name_sm).toBe('Y');
    expect(mapped.jcc_name_nsm).toBe('Y');
    expect(mapped.jcc_name_dh).toBe('Y');
    expect(mapped.jcc_name_vh).toBe('Y');
  });

  test('maps vertical from row.vertical or row.VERTICAL', async () => {
    const { exportDailyCallDetailReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-02',
      division_code: 'D1',
      emp_division: 'Division',
      vertical: 'ACUTE',
      emp_position_code: 1,
      emp_position: 'POS',
      employee_cd: 'E1',
      employee_name: 'TM',
      emp_hq_id: 'HQ1',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_name: 'ASM Name',
      rsm_alignment_id: 'R1',
      rsm_alignment_name: 'RSM',
      rsm_emp_name: 'RSM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_name: 'SM Name',
      customer_type: 'T',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_desc: 'S',
      doctor_tagging: 'TAG',
      doctor_category: 'Cat',
      cegedim_event_id: 'EV1',
      event_date: '2026-01-02',
      call_event_time: '09:00',
      call_event_time_category_desc: 'AM',
      call_submit_date: '2026-01-02',
      pob_units: 0,
      pob_value: 0,
      pob_orders: 0,
    };

    await exportDailyCallDetailReportToExcel([sourceRow]);

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow(sourceRow);
    expect(mapped.vertical).toBe('ACUTE');

    const rowWithUppercase = { ...sourceRow, vertical: undefined, VERTICAL: 'CHRONIC' };
    const mappedUppercase = callArgs.mapRow(rowWithUppercase);
    expect(mappedUppercase.vertical).toBe('CHRONIC');
  });

  test('mapRow returns N for NA, empty and null JCC names', async () => {
    const { exportDailyCallDetailReportToExcel } = await importModule();

    const sourceRow = {
      time_key: '2026-01-02',
      emp_position_code: 1,
      emp_position: 'POS',
      employee_cd: 'E1',
      employee_name: 'TM',
      division_code: 'D1',
      emp_division: 'Div',
      emp_hq_id: 'HQ1',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_name: 'ASM Name',
      rsm_alignment_id: 'R1',
      rsm_alignment_name: 'RSM',
      rsm_emp_name: 'RSM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_name: 'SM Name',
      customer_type: 'T',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_desc: 'S',
      doctor_tagging: 'TAG',
      doctor_category: 'Cat',
      cegedim_event_id: 'EV1',
      event_date: '2026-01-02',
      call_event_time: '09:00',
      call_event_time_category_desc: 'AM',
      call_submit_date: '2026-01-02',
      jcc_name_asm: 'NA',
      jcc_name_rsm: '',
      jcc_name_sm: '   ',
      jcc_name_nsm: null,
      jcc_name_dh: undefined,
      jcc_name_vh: 'na',
    };

    await exportDailyCallDetailReportToExcel([sourceRow]);

    const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
    const mapped = callArgs.mapRow(sourceRow);

    expect(mapped.jcc_name_asm).toBe('N');
    expect(mapped.jcc_name_rsm).toBe('N');
    expect(mapped.jcc_name_sm).toBe('N');
    expect(mapped.jcc_name_nsm).toBe('N');
    expect(mapped.jcc_name_dh).toBe('N');
    expect(mapped.jcc_name_vh).toBe('N');
  });

  describe('cegedim_event_id (toSafeString)', () => {
    const minimalRow = (overrides = {}) => ({
      time_key: '2026-01-02',
      emp_position_code: 1,
      emp_position: 'POS',
      employee_cd: 'E1',
      employee_name: 'TM',
      division_code: 'D1',
      emp_division: 'Div',
      emp_hq_id: 'HQ1',
      emp_hq_name: 'HQ',
      asm_alignment_id: 'A1',
      asm_alignment_name: 'ASM',
      asm_emp_name: 'ASM Name',
      rsm_alignment_id: 'R1',
      rsm_alignment_name: 'RSM',
      rsm_emp_name: 'RSM Name',
      sm_alignment_id: 'S1',
      sm_alignment_name: 'SM',
      sm_emp_name: 'SM Name',
      customer_type: 'T',
      drl_customer_oce_id: 'O1',
      cegedim_customer_id: 'C1',
      doctor_name: 'Doc',
      classification_type: 'A',
      speciality_desc: 'S',
      doctor_tagging: 'TAG',
      doctor_category: 'Cat',
      event_date: '2026-01-02',
      call_event_time: '09:00',
      call_event_time_category_desc: 'AM',
      call_submit_date: '2026-01-02',
      pob_units: 0,
      pob_value: 0,
      pob_orders: 0,
      ...overrides,
    });

    test('maps cegedim_event_id as string when value is already a string', async () => {
      const { exportDailyCallDetailReportToExcel } = await importModule();

      const sourceRow = minimalRow({ cegedim_event_id: 'EV-STRING-001' });
      await exportDailyCallDetailReportToExcel([sourceRow]);

      const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
      const mapped = callArgs.mapRow(sourceRow);
      expect(mapped.cegedim_event_id).toBe('EV-STRING-001');
      expect(typeof mapped.cegedim_event_id).toBe('string');
    });

    test('converts cegedim_event_id to string when value is a number', async () => {
      const { exportDailyCallDetailReportToExcel } = await importModule();

      const sourceRow = minimalRow({ cegedim_event_id: 987654321 });
      await exportDailyCallDetailReportToExcel([sourceRow]);

      const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
      const mapped = callArgs.mapRow(sourceRow);
      expect(mapped.cegedim_event_id).toBe('987654321');
      expect(typeof mapped.cegedim_event_id).toBe('string');
    });

    test('keeps cegedim_event_id as null when both lowercase and uppercase are null/undefined', async () => {
      const { exportDailyCallDetailReportToExcel } = await importModule();

      const sourceRow = minimalRow({ cegedim_event_id: null });
      delete sourceRow.CEGEDIM_EVENT_ID;

      await exportDailyCallDetailReportToExcel([sourceRow]);

      const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
      const mapped = callArgs.mapRow(sourceRow);
      expect(mapped.cegedim_event_id).toBeNull();
    });

    test('uses CEGEDIM_EVENT_ID fallback and converts to string when number', async () => {
      const { exportDailyCallDetailReportToExcel } = await importModule();

      const sourceRow = minimalRow({ CEGEDIM_EVENT_ID: 123456 });
      delete sourceRow.cegedim_event_id;

      await exportDailyCallDetailReportToExcel([sourceRow]);

      const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
      const mapped = callArgs.mapRow(sourceRow);
      expect(mapped.cegedim_event_id).toBe('123456');
      expect(typeof mapped.cegedim_event_id).toBe('string');
    });

    test('converts cegedim_event_id to string when value is BigInt', async () => {
      const { exportDailyCallDetailReportToExcel } = await importModule();

      const sourceRow = minimalRow({ cegedim_event_id: BigInt(9007199254740991) });
      await exportDailyCallDetailReportToExcel([sourceRow]);

      const callArgs = exportSingleSheetReportToExcelMock.mock.calls[0][0];
      const mapped = callArgs.mapRow(sourceRow);
      expect(mapped.cegedim_event_id).toBe('9007199254740991');
      expect(typeof mapped.cegedim_event_id).toBe('string');
    });
  });
});
