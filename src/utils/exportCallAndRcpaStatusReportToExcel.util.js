import {
  formatDateDDMMMYYSingleDigitDate,
  formatDateTimeYYYYMMDDHHmmss,
} from './astra-report.util.js';
import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';

/**
 * Export Call and RCPA Status Report rows to a single-sheet file (Excel or CSV).
 * Columns and styling are aligned with the UI grid. ADMIN role exports as CSV; other roles as XLSX.
 *
 * @param {Array<Object>} rows - Call and RCPA Status rows
 * @param {{ exportFormat?: 'xlsx' | 'csv' }} [options] - exportFormat: 'csv' for ADMIN, 'xlsx' otherwise
 * @returns {Promise<{filePath: string, fileName: string}>}
 */
export const exportCallAndRcpaStatusReportToExcel = async (rows = [], options = {}) => {
  const { exportFormat = 'xlsx' } = options;
  // Columns in the exact sequence and format as shown in the UI
  const columns = [
    { header: 'Time Key', key: 'time_key', width: 15 },
    { header: 'TM Position ID', key: 'tm_position_id', width: 15 },
    { header: 'TM Position NAME', key: 'tm_position_name', width: 22 },
    { header: 'TM ID', key: 'tm_id', width: 12 },
    { header: 'TM DESC', key: 'tm_desc', width: 22 },
    { header: 'Division ID', key: 'division_id', width: 14 },
    { header: 'Division NAME', key: 'division_name', width: 20 },
    // { header: 'Cluster/Vertical', key: 'vertical', width: 18 },
    { header: 'TM HQ Name', key: 'tm_hq_name', width: 22 },
    { header: 'ASM Position ID', key: 'asm_position_id', width: 16 },
    { header: 'ASM Position NAME', key: 'asm_position_name', width: 22 },
    { header: 'ASM ID', key: 'asm_id', width: 12 },
    { header: 'ASM DESC', key: 'asm_desc', width: 22 },
    { header: 'RSM Position ID', key: 'rsm_position_id', width: 16 },
    { header: 'RSM Position NAME', key: 'rsm_position_name', width: 22 },
    { header: 'RSM ID', key: 'rsm_id', width: 12 },
    { header: 'RSM DESC', key: 'rsm_desc', width: 22 },
    { header: 'SM Position ID', key: 'sm_position_id', width: 16 },
    { header: 'SM Position DESC', key: 'sm_position_desc', width: 22 },
    { header: 'SM ID', key: 'sm_id', width: 12 },
    { header: 'SM DESC', key: 'sm_desc', width: 22 },
    { header: 'Customer OCE ID', key: 'customer_oce_id', width: 16 },
    { header: 'Customer ID', key: 'customer_id', width: 16 },
    { header: 'Customer Name', key: 'customer_name', width: 30 },
    { header: 'Customer Classification', key: 'customer_classification', width: 22 },
    { header: 'DSC Flag', key: 'dsc_flag', width: 10 },
    { header: 'Customer Speciality', key: 'customer_speciality', width: 22 },
    { header: 'Customer Tagging', key: 'customer_tagging', width: 18 },
    { header: 'ASM Focussed Doctor', key: 'asm_focussed_doctor', width: 20 },
    { header: 'RSM Focussed Doctor', key: 'rsm_focussed_doctor', width: 20 },
    { header: 'CRM Doc Flag', key: 'crm_doc_flag', width: 14 },
    { header: 'Digicx Flag', key: 'digicx_flag', width: 14 },
    { header: 'Medvol Flag', key: 'medvol_flag', width: 14 },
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
    // { header: 'ASM FOCUSED FLAG', key: 'asm_focused_flag', width: 18 },
    // { header: 'RSM FOCUSED FLAG', key: 'rsm_focused_flag', width: 18 },
    // { header: 'ASM TOP 50 FLAG', key: 'asm_top_50_flag', width: 16 },
    // { header: 'RSM TOP 50 FLAG', key: 'rsm_top_50_flag', width: 16 },
    // { header: 'TM TOP 30 FLAG', key: 'tm_top_30_flag', width: 16 },
    // { header: 'ASM TOP N FLAG', key: 'asm_top_n_flag', width: 16 },
    // { header: 'AOP FLAG', key: 'aop_flag', width: 12 },
    { header: 'GSPed Doc RCPAed', key: 'gsped_doc_rcpaed', width: 18 },
    { header: 'CIS score', key: 'cis_score', width: 12 },
    { header: '# Physical Calls', key: 'physical_calls', width: 16 },
    { header: '# Digital Calls', key: 'digital_calls', width: 16 },
    { header: '# Quick Bytes', key: 'quick_bytes', width: 14 },
    { header: 'RCPA Status', key: 'rcpa_status', width: 14 },
    { header: 'Latest RCPA Date in last 3 months', key: 'latest_rcpa_date', width: 30 },
    { header: 'RCPA Status in month (based Mandate)', key: 'rcpa_status_month', width: 32 },
    { header: 'RCPA Status in quarter (based Mandate)', key: 'rcpa_status_quarter', width: 34 },
    { header: '# DRL Brands RCPAed', key: 'drl_brands_rcpaed', width: 20 },
    { header: 'DRL RCPA Value', key: 'drl_rcpa_value', width: 16 },
    { header: '# Comp Brands RCPAed', key: 'comp_brands_rcpaed', width: 26 },
    { header: 'Competitor RCPA Value', key: 'comp_rcpa_value', width: 22 },
    { header: 'GSP Potential', key: 'gsp_potential', width: 14 },
    { header: 'GSP Value', key: 'gsp_value', width: 12 },
    { header: 'POB Qty', key: 'pob_quantity', width: 14 },
    { header: 'POB Value', key: 'pob_value', width: 12 },
    { header: '# ASM JCC (Month)', key: 'asm_jcc_month', width: 18 },
    { header: '# ASM JCC (Quarter)', key: 'asm_jcc_quarter', width: 20 },
    { header: '# RSM JCC (Month)', key: 'rsm_jcc_month', width: 18 },
    { header: '# RSM JCC (Quarter)', key: 'rsm_jcc_quarter', width: 20 },
    { header: '# SM JCC', key: 'sm_jcc', width: 12 },
    { header: '# NSM JCC', key: 'nsm_jcc', width: 14 },
    { header: '# DH JCC', key: 'dh_jcc', width: 12 },
    { header: '# VH JCC', key: 'vh_jcc', width: 12 },
  ];

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for Call and RCPA Status Excel export',
    fileNameSuffix: 'Call_And_RCPA_Status_Report',
    sheetName: 'Call and RCPA Status',
    csvName: 'Call And RCPA Report',
    columns,
    exportFormat,
    mapRow: (row) => ({
      // Time Key (dynamic Indian date/time formatting)
      time_key: formatDateDDMMMYYSingleDigitDate(row.time_key ?? null),

      // TM / Hierarchy
      tm_position_id: row.emp_position_cd ?? null,
      tm_position_name: row.emp_position ?? null,
      tm_id: row.employee_cd ?? null,
      tm_desc: row.employee_name ?? null,
      division_id: row.division_code ?? null,
      division_name: row.emp_division ?? null,
      vertical: row.vertical ?? row.VERTICAL ?? null,
      tm_hq_name: row.emp_hq_name ?? null,

      // ASM
      asm_position_id: row.asm_alignment_id ?? null,
      asm_position_name: row.asm_alignment_name ?? null,
      asm_id: row.asm_emp_code ?? null,
      asm_desc: row.asm_emp_name ?? null,

      // RSM
      rsm_position_id: row.rsm_alignment_id ?? null,
      rsm_position_name: row.rsm_alignment_name ?? null,
      rsm_id: row.rsm_emp_code ?? null,
      rsm_desc: row.rsm_emp_name ?? null,

      // SM
      sm_position_id: row.sm_alignment_id ?? null,
      sm_position_desc: row.sm_alignment_name ?? null,
      sm_id: row.sm_emp_code ?? null,
      sm_desc: row.sm_emp_name ?? null,

      // Customer
      customer_oce_id: row.drl_customer_oce_id ?? null,
      customer_id: row.cegedim_customer_id ?? null,
      customer_name: row.doctor_name ?? null,
      customer_classification: row.classification_type ?? null,
      dsc_flag: row.div_super_core_flag ?? null,
      customer_speciality: row.speciality_code ?? null,
      customer_tagging: row.doc_tagging ?? row.doc_tagging ?? null,

      // Doctor Flags
      asm_focussed_doctor: row.asm_focused_doctor ?? null,
      rsm_focussed_doctor: row.rsm_focused_doctor ?? null,
      crm_doc_flag: row.crm_doc_flag ?? null,
      digicx_flag: row.digicx_flag ?? null,
      medvol_flag: row.medvol_flag ?? null,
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
      asm_focused_flag: row.asm_focused_flag ?? row.ASM_FOCUSED_FLAG ?? null,
      rsm_focused_flag: row.rsm_focused_flag ?? row.RSM_FOCUSED_FLAG ?? null,
      asm_top_50_flag: row.asm_top_50_flag ?? row.ASM_TOP_50_FLAG ?? null,
      rsm_top_50_flag: row.rsm_top_50_flag ?? row.RSM_TOP_50_FLAG ?? null,
      tm_top_30_flag: row.tm_top_30_flag ?? row.TM_TOP_30_FLAG ?? null,
      asm_top_n_flag: row.asm_top_n_flag ?? row.ASM_TOP_N_FLAG ?? null,
      aop_flag: row.aop_flag ?? row.AOP_FLAG ?? null,
      gsped_doc_rcpaed: row.gsped_doc_rcpaed ?? row.gsp_doc_rcpaed_flag ?? null,

      // Metrics
      cis_score: row.cis_score ?? 0,
      physical_calls: row.physical_visit_made ?? 0,
      digital_calls: row.digital_visit_made ?? 0,
      quick_bytes: row.number_of_quickbytes ?? 0,

      // RCPA Status (latest_rcpa_date: YYYY-MM-DD HH:mm:ss for Excel and CSV)
      rcpa_status: row.rcpa_flag == 1 ? 'Y' : 'N',
      latest_rcpa_date: formatDateTimeYYYYMMDDHHmmss(row.latest_rcpa_date ?? null),
      rcpa_status_month: row.mth_brand_rcpaed ?? row.rcpa_flag_mth ?? null,
      rcpa_status_quarter: row.qtr_brand_rcpaed ?? null,

      // DRL Brands
      drl_brands_rcpaed: row.number_rcpaed ?? 0,
      drl_rcpa_value: row.drl_rcpa ?? 0,
      comp_brands_rcpaed: row.comp_brand_count ?? 0,
      comp_rcpa_value: row.comp_rcpa ?? 0,
      gsp_potential: row.mrk_potential ?? 0,
      gsp_value: row.drl_target ?? 0,
      pob_quantity: row.pob_quantity ?? 0,
      pob_value: row.pob_order_value ?? 0,

      // JCC Counts (at the end)
      asm_jcc_month: row.asm_jcc === 'Y' ? 1 : 0,
      asm_jcc_quarter: row.asm_jcc_qtr === 'Y' ? 1 : 0,
      rsm_jcc_month: row.rsm_jcc === 'Y' ? 1 : 0,
      rsm_jcc_quarter: row.rsm_jcc_qtr === 'Y' ? 1 : 0,
      sm_jcc: row.sm_jcc === 'Y' ? 1 : 0,
      nsm_jcc: row.nsm_jcc === 'Y' ? 1 : 0,
      dh_jcc: row.dh_jcc === 'Y' ? 1 : 0,
      vh_jcc: row.vh_jcc === 'Y' ? 1 : 0,
    }),
  });
};
