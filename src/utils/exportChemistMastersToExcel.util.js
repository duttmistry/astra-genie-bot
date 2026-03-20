import { formatDateDDMMMYYSingleDigitDate } from './astra-report.util.js';
import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';

/**
 * Export Chemist Masters rows to a simple single-sheet Excel file.
 * Columns are aligned with the Chemist Masters grid / export shape.
 *
 * @param {Array<Object>} rows - Shaped Chemist Masters rows
 * @returns {Promise<{filePath: string, fileName: string}>}
 */
export const exportChemistMastersToExcel = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for Chemist Masters Excel export');
  }

  const columns = [
    { header: 'Time Key', key: 'time_key', width: 18 },
    { header: 'EMP DIVISION', key: 'emp_division', width: 22 },
    { header: 'EMPLOYEE CD', key: 'employee_cd', width: 18 },
    { header: 'EMPLOYEE NAME', key: 'employee_name', width: 26 },
    { header: 'EMP POSITION CD', key: 'emp_position_code', width: 20 },
    { header: 'EMP POSITION', key: 'emp_position', width: 22 },
    { header: 'EMP HQ ID', key: 'emp_hq_id', width: 16 },
    { header: 'EMP HQ NAME', key: 'emp_hq_name', width: 24 },
    { header: 'ADDRESS', key: 'address', width: 34 },
    { header: 'ASM Name', key: 'asm_emp_name', width: 24 },
    { header: 'ASM Position ID', key: 'asm_alignment_id', width: 20 },
    { header: 'ASM Position Name', key: 'asm_alignment_name', width: 24 },
    { header: 'RSM Name', key: 'rsm_emp_name', width: 24 },
    { header: 'RSM_Position_ID', key: 'rsm_alignment_id', width: 20 },
    { header: 'RSM Position Name', key: 'rsm_alignment_name', width: 24 },
    { header: 'Chemist_ID', key: 'chemist_id', width: 18 },
    { header: 'Chemist_Name', key: 'chemist_name', width: 28 },
    { header: 'Phone number', key: 'phone_number', width: 18 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'State', key: 'state', width: 18 },
    { header: 'City', key: 'city', width: 18 },
    { header: 'Postal_Code', key: 'postal_code', width: 16 },
  ];

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for Chemist Masters Excel export',
    fileNameSuffix: 'Chemist_Masters_Report',
    sheetName: 'Chemist Masters',
    columns,
    mapRow: (row) => ({
      emp_division: row.emp_division ?? null,
      employee_cd: row.employee_cd ?? null,
      employee_name: row.employee_name ?? null,
      emp_position_code: row.emp_position_code ?? null,
      emp_position: row.emp_position ?? null,
      emp_hq_id: row.emp_hq_id ?? null,
      emp_hq_name: row.emp_hq_name ?? null,
      address: row.address ?? null,
      asm_emp_name: row.asm_emp_name ?? null,
      asm_alignment_id: row.asm_alignment_id ?? null,
      asm_alignment_name: row.asm_alignment_name ?? null,
      rsm_emp_name: row.rsm_emp_name ?? null,
      rsm_alignment_id: row.rsm_alignment_id ?? null,
      rsm_alignment_name: row.rsm_alignment_name ?? null,
      chemist_id: row.chemist_id ?? null,
      chemist_name: row.chemist_name ?? null,
      email: row.email ?? null,
      phone_number: row.phone_number ?? null,
      city: row.city ?? null,
      state: row.state ?? null,
      postal_code: row.postal_code ?? null,
      time_key: formatDateDDMMMYYSingleDigitDate(row.time_key ?? null),
    }),
  });
};
