import { formatDateDDMMMYYSingleDigitDate, formatDateOrDateTimeIndian } from './astra-report.util.js';
import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';

/**
 * Export Sample and Promo report rows to a simple single-sheet Excel file.
 * Columns are aligned with the grid used in the UI.
 *
 * @param {Array<Object>} rows - Shaped Sample & Promo rows
 * @returns {Promise<{filePath: string, fileName: string}>}
 */
export const exportSampleAndPromoReportToExcel = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for Sample and Promo Excel export');
  }

  const columns = [
    // Match hierarchy columns shown in the grid (similar to screenshot)
    { header: 'Time Period', key: 'time_key', width: 18 },
    { header: 'TM Position ID', key: 'tm_position_id', width: 18 },
    { header: 'TM Position Name', key: 'tm_position_name', width: 24 },
    { header: 'TM ID', key: 'tm_id', width: 14 },
    { header: 'TM DESC', key: 'tm_desc', width: 24 },
    { header: 'Division Code', key: 'division_code', width: 16 },
    { header: 'Division Name', key: 'division_name', width: 22 },
    // { header: 'Cluster/Vertical', key: 'vertical', width: 18 },
    { header: 'TM HQ ID', key: 'tm_hq_id', width: 16 },
    { header: 'TM HQ Name', key: 'tm_hq_name', width: 22 },
    { header: 'ASM Position ID', key: 'asm_position_id', width: 18 },
    { header: 'ASM Position Name', key: 'asm_position_name', width: 24 },
    { header: 'ASM', key: 'asm_name', width: 22 },
    { header: 'RSM Position ID', key: 'rsm_position_id', width: 18 },
    { header: 'RSM Position Name', key: 'rsm_position_name', width: 24 },
    { header: 'RSM', key: 'rsm_name', width: 22 },
    { header: 'SM Position ID', key: 'sm_position_id', width: 18 },
    { header: 'SM Position Name', key: 'sm_position_name', width: 24 },
    { header: 'SM', key: 'sm_name', width: 22 },

    // Customer columns (as in bottom part of grid)
    { header: 'Customer OCE ID', key: 'customer_oce_id', width: 18 },
    { header: 'Customer ID', key: 'customer_id', width: 18 },
    { header: 'Customer DESC', key: 'customer_desc', width: 30 },
    { header: 'Customer Type', key: 'customer_type', width: 18 },
    { header: 'Customer Classification', key: 'customer_classification', width: 24 },
    { header: 'Customer Speciality', key: 'customer_speciality', width: 22 },
    { header: 'Customer Segment', key: 'customer_segment', width: 18 },
    { header: 'Customer Tagging', key: 'customer_tagging', width: 18 },

    // Flags
    // { header: 'SUPER CORE PLUS FLAG', key: 'super_core_plus_flag', width: 18 },
    // { header: 'SUPER CORE FLAG', key: 'super_core_flag', width: 16 },
    // { header: 'DIGICX FLAG', key: 'digicx_flag', width: 14 },
    // { header: 'MEDVOL FLAG', key: 'medvol_flag', width: 14 },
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
    // { header: 'CRM DOC FLAG', key: 'crm_doc_flag', width: 16 },
    // { header: 'ASM TOP N FLAG', key: 'asm_top_n_flag', width: 16 },
    // { header: 'AOP FLAG', key: 'aop_flag', width: 12 },

    // Keep core Sample & Promo measures at the end
    { header: 'Product Type', key: 'product_type', width: 14 },
    { header: 'Product Name', key: 'product_name', width: 40 },
    { header: 'Customer Category', key: 'customer_category', width: 24 },
    { header: 'Quantity', key: 'quantity', width: 10 },
  ];

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for Sample and Promo Excel export',
    fileNameSuffix: 'Sample_And_Promo_Report',
    sheetName: 'Sample & Promo',
    columns,
    // Data rows
    mapRow: (row) => ({
      time_key: formatDateDDMMMYYSingleDigitDate(row.time_key ?? null),
      tm_position_id: row.tm_position_id ?? null,
      tm_position_name: row.tm_position_name ?? null,
      tm_id: row.tm_id ?? null,
      tm_desc: row.tm_desc ?? null,
      division_code: row.division_code ?? null,
      division_name: row.division_name ?? null,
      vertical: row.vertical ?? row.VERTICAL ?? null,
      tm_hq_id: row.tm_hq_name ?? null,
      tm_hq_name: row.tm_hq_name ?? null,
      asm_position_id: row.asm_position_id ?? null,
      asm_position_name: row.asm_position_name ?? null,
      asm_name: row.asm_name ?? null,
      rsm_position_id: row.rsm_position_id ?? null,
      rsm_position_name: row.rsm_position_name ?? null,
      rsm_name: row.rsm_name ?? null,
      sm_position_id: row.sm_position_id ?? null,
      sm_position_name: row.sm_position_name ?? null,
      sm_name: row.sm_name ?? null,
      customer_oce_id: row.customer_oce_id ?? null,
      customer_id: row.customer_id ?? null,
      customer_desc: row.customer_desc ?? null,
      customer_type: row.customer_type ?? null,
      customer_classification: row.customer_classification ?? null,
      customer_speciality: row.customer_speciality ?? null,
      customer_segment: row.customer_segment ?? null,
      customer_tagging: row.customer_tagging ?? null,
      // Flags
      // super_core_plus_flag: row.super_core_plus_flag ?? row.SUPER_CORE_PLUS_FLAG ?? null,
      // super_core_flag: row.super_core_flag ?? row.SUPER_CORE_FLAG ?? null,
      // digicx_flag: row.digicx_flag ?? row.DIGICX_FLAG ?? null,
      // medvol_flag: row.medvol_flag ?? row.MEDVOL_FLAG ?? null,
      // pv_addition_flag: row.pv_addition_flag ?? row.PV_ADDITION_FLAG ?? null,
      // pv_frequency_flag: row.pv_frequency_flag ?? row.PV_FREQUENCY_FLAG ?? null,
      // div_super_core_flag: row.div_super_core_flag ?? row.DIV_SUPER_CORE_FLAG ?? null,
      // div_super_core_star_flag:
      //   row.div_super_core_star_flag ?? row.DIV_SUPER_CORE_STAR_FLAG ?? null,
      // dsc_regain_flag: row.dsc_regain_flag ?? row.DSC_REGAIN_FLAG ?? null,
      // sog_flag: row.sog_flag ?? row.SOG_FLAG ?? null,
      // sog_hvi_flag: row.sog_hvi_flag ?? row.SOG_HVI_FLAG ?? null,
      // ready_kare_flag: row.ready_kare_flag ?? row.READY_KARE_FLAG ?? null,
      // asm_focused_flag: row.asm_focused_flag ?? row.ASM_FOCUSED_FLAG ?? null,
      // rsm_focused_flag: row.rsm_focused_flag ?? row.RSM_FOCUSED_FLAG ?? null,
      // asm_top_50_flag: row.asm_top_50_flag ?? row.ASM_TOP_50_FLAG ?? null,
      // rsm_top_50_flag: row.rsm_top_50_flag ?? row.RSM_TOP_50_FLAG ?? null,
      // tm_top_30_flag: row.tm_top_30_flag ?? row.TM_TOP_30_FLAG ?? null,
      // crm_doc_flag: row.crm_doc_flag ?? row.CRM_DOC_FLAG ?? null,
      // asm_top_n_flag: row.asm_top_n_flag ?? row.ASM_TOP_N_FLAG ?? null,
      // aop_flag: row.aop_flag ?? row.AOP_FLAG ?? null,
      customer_category: row.customer_category ?? null,
      product_type: row.product_type ?? 'NA',
      product_name: row.product_name ?? null,
      quantity: row.quantity ?? 0,
    }),
  });
};
