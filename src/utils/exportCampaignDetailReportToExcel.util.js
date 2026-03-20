import { formatDateDDMMMYYSingleDigitDate, formatDateOrDateTimeIndian } from './astra-report.util.js';
import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';

/**
 * Export Campaign Detail report rows to a single-sheet Excel file.
 *
 * @param {Array<Object>} rows - Campaign Detail report rows
 * @returns {Promise<{filePath: string, fileName: string}>}
 */
export const exportCampaignDetailReportToExcel = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for Campaign Detail Excel export');
  }

  const columns = [
    { header: 'TimeKey', key: 'time_key', width: 18 },
    { header: 'TM Position ID', key: 'tm_position_id', width: 18 },
    { header: 'TM Position Name', key: 'tm_position_code', width: 20 },
    { header: 'TM ID', key: 'tm_id', width: 14 },
    { header: 'TM DESC', key: 'tm_desc', width: 24 },
    { header: 'Division Code', key: 'division_code', width: 16 },
    { header: 'Division Name', key: 'division_name', width: 22 },
    { header: 'TM HQ ID', key: 'tm_hq_id', width: 16 },
    { header: 'TM HQ Name', key: 'tm_hq_name', width: 22 },
    { header: 'ASM Position ID', key: 'asm_position_id', width: 18 },
    { header: 'ASM Position Name', key: 'asm_position_name', width: 24 },
    { header: 'ASM', key: 'asm', width: 22 },
    { header: 'RSM Position ID', key: 'rsm_position_id', width: 18 },
    { header: 'RSM Position Name', key: 'rsm_position_name', width: 24 },
    { header: 'RSM', key: 'rsm', width: 22 },
    { header: 'SM Position ID', key: 'sm_position_id', width: 18 },
    { header: 'SM Position Name', key: 'sm_position_name', width: 24 },
    { header: 'SM Name', key: 'sm', width: 22 },
    { header: 'Customer OCE ID', key: 'customer_oce_id', width: 18 },
    { header: 'Customer ID', key: 'customer_id', width: 18 },
    { header: 'Customer DESC', key: 'customer_name', width: 30 },
    { header: 'Customer Classification', key: 'customer_classification', width: 24 },
    { header: 'Customer Speciality', key: 'customer_speciality', width: 22 },
    { header: 'Customer Tagging', key: 'customer_tagging', width: 20 },
    { header: 'Campaign Name', key: 'campaign_name', width: 30 },
    { header: 'Campaign Activity Date', key: 'campaign_activity_date', width: 22 },
    { header: 'Customer Category', key: 'doctor_category', width: 20 },
    // { header: 'Month Period', key: 'month_period', width: 16 },
    // { header: 'Call Event Time Slot', key: 'call_event_time_slot', width: 20 },
    // { header: 'Vertical', key: 'vertical', width: 18 },
  ];

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for Campaign Detail Excel export',
    fileNameSuffix: 'Campaign_Detail_Report',
    sheetName: 'Campaign Detail',
    columns,
    mapRow: (row) => ({
      time_key: formatDateDDMMMYYSingleDigitDate(row.time_key ?? null),
      tm_position_id: row.tm_position_id ?? null,
      tm_position_code: row.tm_position_code ?? null,
      tm_id: row.tm_id ?? null,
      tm_desc: row.tm_desc ?? null,
      division_code: row.division_code ?? null,
      division_name: row.division_name ?? null,
      tm_hq_id: row.tm_hq_id ?? null,
      tm_hq_name: row.tm_hq_name ?? null,
      asm_position_id: row.asm_position_id ?? null,
      asm_position_name: row.asm_position_name ?? null,
      asm: row.asm ?? null,
      rsm_position_id: row.rsm_position_id ?? null,
      rsm_position_name: row.rsm_position_name ?? null,
      rsm: row.rsm ?? null,
      sm_position_id: row.sm_position_id ?? null,
      sm_position_name: row.sm_position_name ?? null,
      sm: row.sm ?? null,
      customer_oce_id: row.customer_oce_id ?? null,
      customer_id: row.customer_id ?? null,
      customer_name: row.customer_name ?? null,
      customer_speciality: row.customer_speciality ?? null,
      customer_classification: row.customer_classification ?? null,
      customer_tagging: row.customer_tagging ?? null,
      campaign_name: row.campaign_name ?? null,
      campaign_activity_date: formatDateOrDateTimeIndian(row.campaign_activity_date ?? null),
      doctor_category: row.doctor_category ?? null,
      month_period: row.month_period ?? null,
      call_event_time_slot: row.call_event_time_slot ?? null,
      vertical: row.vertical ?? null,
    }),
  });
};
