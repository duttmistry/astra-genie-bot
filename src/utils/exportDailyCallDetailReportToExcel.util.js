import {
  formatDateDDMMMYYSingleDigitDate,
  toSafeString,
} from './astra-report.util.js';
import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';

const toJccPresenceFlag = (value) => {
  if (value == null) {
    return 'N';
  }

  if (typeof value === 'string') {
    const normalized = value.trim().toUpperCase();
    return normalized && normalized !== 'NA' ? 'Y' : 'N';
  }

  return value ? 'Y' : 'N';
};

/**
 * Export Daily Call Detail report rows to a single-sheet Excel file.
 * Columns and styling are aligned with the UI grid (purple headers, white text).
 *
 * @param {Array<Object>} rows - Daily Call Detail rows
 * @returns {Promise<{filePath: string, fileName: string}>}
 */
export const exportDailyCallDetailReportToExcel = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for Daily Call Detail Excel export');
  }

  // Columns matching the grid in the UI (keys aligned with shaped helper-style data)
  const columns = [
    // TM / Hierarchy
    { header: 'TimeKey', key: 'time_key', width: 15 },
    { header: 'TM Position ID', key: 'tm_position_id', width: 15 },
    { header: 'TM Position Name', key: 'tm_position_name', width: 22 },
    { header: 'TM ID', key: 'tm_id', width: 12 },
    { header: 'TM Name', key: 'tm_name', width: 22 },
    { header: 'Division Code', key: 'division_code', width: 14 },
    { header: 'Division Name', key: 'division_name', width: 20 },
    // { header: 'Cluster/Vertical', key: 'vertical', width: 18 },
    { header: 'TM HQ ID', key: 'tm_hq_id', width: 12 },
    { header: 'TM HQ Name', key: 'tm_hq_name', width: 22 },
    { header: 'ASM Position ID', key: 'asm_position_id', width: 16 },
    { header: 'ASM Position Name', key: 'asm_position_name', width: 22 },
    { header: 'ASM Name', key: 'asm_name', width: 22 },
    { header: 'RSM Position ID', key: 'rsm_position_id', width: 16 },
    { header: 'RSM Position Name', key: 'rsm_position_name', width: 22 },
    { header: 'RSM Name', key: 'rsm_name', width: 22 },
    { header: 'SM Position ID', key: 'sm_position_id', width: 16 },
    { header: 'SM Position Name', key: 'sm_position_name', width: 22 },
    { header: 'SM Name', key: 'sm_name', width: 22 },
    { header: 'Customer Type', key: 'customer_type', width: 16 },
    { header: 'Customer OCE ID', key: 'customer_oce_id', width: 16 },
    { header: 'Customer ID', key: 'customer_id', width: 16 },
    { header: 'Customer DESC', key: 'customer_desc', width: 22 },
    { header: 'Customer Classification', key: 'customer_classification', width: 20 },
    { header: 'Customer Speciality', key: 'customer_speciality', width: 18 },
    { header: 'Customer Tagging', key: 'customer_tagging', width: 18 },

    // Call-level details
    { header: 'Call ID', key: 'cegedim_event_id', width: 22 },
    { header: 'Click Stream Date', key: 'event_date', width: 18 },
    { header: 'Click Stream Time', key: 'call_event_time', width: 18 },
    { header: 'Time Category', key: 'call_event_time_category_desc', width: 18 },
    { header: 'Call Submission Date', key: 'call_submit_date', width: 20 },
    { header: 'E-Detailed Flag', key: 'e_detail_flg', width: 14 },
    { header: 'RSM FOCUSED FLAG', key: 'rsm_focused_flag', width: 18 },
    { header: 'ASM FOCUSED FLAG', key: 'asm_focused_flag', width: 18 },
    { header: 'DIGICX FLAG', key: 'digicx_flag', width: 14 },
    { header: 'MEDVOL FLAG', key: 'medvol_flag', width: 14 },
    // { header: 'SUPER CORE PLUS FLAG', key: 'super_core_plus_flag', width: 18 },
    // { header: 'SUPER CORE FLAG', key: 'super_core_flag', width: 16 },
    // { header: 'PV ADDITION FLAG', key: 'pv_addition_flag', width: 16 },
    // { header: 'PV FREQUENCY FLAG', key: 'pv_frequency_flag', width: 18 },
    // { header: 'DIV SUPER CORE FLAG', key: 'div_super_core_flag', width: 20 },
    // { header: 'DIV SUPER CORE STAR FLAG', key: 'div_super_core_star_flag', width: 22 },
    // { header: 'DSC REGAIN FLAG', key: 'dsc_regain_flag', width: 18 },
    // { header: 'SOG FLAG', key: 'sog_flag', width: 12 },
    // { header: 'SOG HVI FLAG', key: 'sog_hvi_flag', width: 16 },
    // { header: 'READY KARE FLAG', key: 'ready_kare_flag', width: 18 },
    // { header: 'ASM TOP 50 FLAG', key: 'asm_top_50_flag', width: 16 },
    // { header: 'RSM TOP 50 FLAG', key: 'rsm_top_50_flag', width: 16 },
    // { header: 'TM TOP 30 FLAG', key: 'tm_top_30_flag', width: 16 },
    { header: 'CRM DOC FLAG', key: 'crm_doc_flag', width: 16 },
    // { header: 'ASM TOP N FLAG', key: 'asm_top_n_flag', width: 16 },
    // { header: 'AOP FLAG', key: 'aop_flag', width: 12 },
    { header: 'JCC Flag', key: 'jcc_flg', width: 10 },
    { header: 'JCC ASM Name', key: 'jcc_name_asm', width: 22 },
    { header: 'JCC RSM Name', key: 'jcc_name_rsm', width: 22 },
    { header: 'JCC SM Name', key: 'jcc_name_sm', width: 22 },
    { header: 'JCC NSM Name', key: 'jcc_name_nsm', width: 22 },
    { header: 'JCC DH Name', key: 'jcc_name_dh', width: 22 },
    { header: 'JCC VH Name', key: 'jcc_name_vh', width: 22 },
    { header: 'Customer Category', key: 'customer_category', width: 24 },
    { header: 'POB Number of orders', key: 'pob_orders', width: 20 },
    { header: 'POB Order quantity', key: 'pob_units', width: 18 },
    { header: 'POB Value', key: 'pob_value', width: 14 },
  ];

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for Daily Call Detail Excel export',
    fileNameSuffix: 'Daily_Call_Detail_Report',
    sheetName: 'Daily Call Detail',
    columns,
    // Data rows - map from MV (lowercase/uppercase) columns into shaped export keys
    mapRow: (row) => ({
      time_key: formatDateDDMMMYYSingleDigitDate(
        row.time_key ?? row.TIME_KEY ?? row.time_key_desc ?? row.TIME_KEY_DESC ?? null
      ),
      tm_position_id: row.emp_position_code ?? row.EMP_POSITION_CODE ?? null,
      tm_position_name: row.emp_position ?? row.EMP_POSITION ?? null,
      tm_id: row.employee_cd ?? row.EMPLOYEE_CD ?? null,
      tm_name: row.employee_name ?? row.EMPLOYEE_NAME ?? null,
      division_code: row.division_code ?? row.DIVISION_CODE ?? null,
      division_name: row.emp_division ?? row.EMP_DIVISION ?? null,
      vertical: row.vertical ?? row.VERTICAL ?? null,
      tm_hq_id: row.emp_hq_id ?? row.EMP_HQ_ID ?? null,
      tm_hq_name: row.emp_hq_name ?? row.EMP_HQ_NAME ?? null,
      asm_position_id: row.asm_alignment_id ?? row.ASM_ALIGNMENT_ID ?? null,
      asm_position_name: row.asm_alignment_name ?? row.ASM_ALIGNMENT_NAME ?? null,
      asm_name: row.asm_emp_name ?? row.ASM_EMP_NAME ?? null,
      rsm_position_id: row.rsm_alignment_id ?? row.RSM_ALIGNMENT_ID ?? null,
      rsm_position_name: row.rsm_alignment_name ?? row.RSM_ALIGNMENT_NAME ?? null,
      rsm_name: row.rsm_emp_name ?? row.RSM_EMP_NAME ?? null,
      sm_position_id: row.sm_alignment_id ?? row.SM_ALIGNMENT_ID ?? null,
      sm_position_name: row.sm_alignment_name ?? row.SM_ALIGNMENT_NAME ?? null,
      sm_name: row.sm_emp_name ?? row.SM_EMP_NAME ?? null,

      // Customer info
      customer_type: row.customer_type ?? row.CUSTOMER_TYPE ?? null,
      customer_oce_id: row.drl_customer_oce_id ?? row.DRL_CUSTOMER_OCE_ID ?? null,
      customer_id: row.cegedim_customer_id ?? row.CEGEDIM_CUSTOMER_ID ?? null,
      customer_desc: row.doctor_name ?? row.DOCTOR_NAME ?? null,
      customer_classification: row.classification_type ?? row.CLASSIFICATION_TYPE ?? null,
      customer_speciality: row.speciality_desc ?? row.SPECIALITY_DESC ?? null,
      customer_tagging: row.doctor_tagging ?? row.DOCTOR_TAGGING ?? null,
      customer_category: row.doctor_category ?? row.DOCTOR_CATEGORY ?? null,

      // Call-level details: event_date and call_submit_date as DD-MMM-YY; cegedim_event_id as safe string
      cegedim_event_id: toSafeString(
        row.cegedim_event_id ?? row.CEGEDIM_EVENT_ID ?? null
      ),
      event_date: formatDateDDMMMYYSingleDigitDate(row.event_date ?? row.EVENT_DATE ?? null),
      call_event_time: row.call_event_time ?? row.CALL_EVENT_TIME ?? null,
      call_event_time_category_desc:
        row.call_event_time_category_desc ?? row.CALL_EVENT_TIME_CATEGORY_DESC ?? null,
      call_submit_date: formatDateDDMMMYYSingleDigitDate(
        row.call_submit_date ?? row.CALL_SUBMIT_DATE ?? null
      ),
      e_detail_flg: row.e_detail_flg ?? row.E_DETAIL_FLG ?? null,
      rsm_focused_flag: row.rsm_focused_flag ?? row.RSM_FOCUSED_FLAG ?? null,
      asm_focused_flag: row.asm_focused_flag ?? row.ASM_FOCUSED_FLAG ?? null,
      digicx_flag: row.digicx_flag ?? row.DIGICX_FLAG ?? null,
      medvol_flag: row.medvol_flag ?? row.MEDVOL_FLAG ?? null,
      super_core_plus_flag: row.super_core_plus_flag ?? row.SUPER_CORE_PLUS_FLAG ?? null,
      super_core_flag: row.super_core_flag ?? row.SUPER_CORE_FLAG ?? null,
      pv_addition_flag: row.pv_addition_flag ?? row.PV_ADDITION_FLAG ?? null,
      pv_frequency_flag: row.pv_frequency_flag ?? row.PV_FREQUENCY_FLAG ?? null,
      div_super_core_flag: row.div_super_core_flag ?? row.DIV_SUPER_CORE_FLAG ?? null,
      div_super_core_star_flag:
        row.div_super_core_star_flag ?? row.DIV_SUPER_CORE_STAR_FLAG ?? null,
      dsc_regain_flag: row.dsc_regain_flag ?? row.DSC_REGAIN_FLAG ?? null,
      sog_flag: row.sog_flag ?? row.SOG_FLAG ?? null,
      sog_hvi_flag: row.sog_hvi_flag ?? row.SOG_HVI_FLAG ?? null,
      ready_kare_flag: row.ready_kare_flag ?? row.READY_KARE_FLAG ?? null,
      asm_top_50_flag: row.asm_top_50_flag ?? row.ASM_TOP_50_FLAG ?? null,
      rsm_top_50_flag: row.rsm_top_50_flag ?? row.RSM_TOP_50_FLAG ?? null,
      tm_top_30_flag: row.tm_top_30_flag ?? row.TM_TOP_30_FLAG ?? null,
      crm_doc_flag: row.crm_doc_flag ?? row.CRM_DOC_FLAG ?? null,
      asm_top_n_flag: row.asm_top_n_flag ?? row.ASM_TOP_N_FLAG ?? null,
      aop_flag: row.aop_flag ?? row.AOP_FLAG ?? null,
      jcc_flg: row.jcc_flg ?? row.JCC_FLG ?? null,
      jcc_name_asm: toJccPresenceFlag(row.jcc_name_asm ?? row.JCC_NAME_ASM),
      jcc_name_rsm: toJccPresenceFlag(row.jcc_name_rsm ?? row.JCC_NAME_RSM),
      jcc_name_sm: toJccPresenceFlag(row.jcc_name_sm ?? row.JCC_NAME_SM),
      jcc_name_nsm: toJccPresenceFlag(row.jcc_name_nsm ?? row.JCC_NAME_NSM),
      jcc_name_dh: toJccPresenceFlag(row.jcc_name_dh ?? row.JCC_NAME_DH),
      jcc_name_vh: toJccPresenceFlag(row.jcc_name_vh ?? row.JCC_NAME_VH),
      pob_units: row.pob_units ?? row.POB_UNITS ?? 0,
      pob_value: row.pob_value ?? row.POB_VALUE ?? 0,
      pob_orders: row.pob_orders ?? row.POB_ORDERS ?? 0,
    }),
  });
};
