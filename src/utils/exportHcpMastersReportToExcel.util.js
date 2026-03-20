import { exportSingleSheetReportToExcel } from './singleSheetExcelExport.util.js';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { generateAstraReportFileName } from './astra-report.util.js';

const HCP_MASTERS_COLUMNS = [
  { header: 'EMP_DIVISION', key: 'emp_division', width: 22 },

  { header: 'EMPLOYEE_CD', key: 'employee_cd', width: 14 },
  { header: 'EMPLOYEE_NAME', key: 'employee_name', width: 22 },
  { header: 'EMP_POSITION_CD', key: 'emp_position_cd', width: 16 },
  { header: 'EMP_POSITION', key: 'emp_position', width: 18 },
  { header: 'EMP_HQ_ID', key: 'emp_hq_id', width: 12 },
  { header: 'EMP_HQ_NAME', key: 'emp_hq_name', width: 22 },

  { header: 'ADDRESS', key: 'full_address', width: 28 },

  { header: 'ASM Name', key: 'asm_emp_name', width: 22 },
  { header: 'ASM Position ID', key: 'asm_alignment_id', width: 18 },
  { header: 'ASM Position Name', key: 'asm_alignment_name', width: 22 },
  { header: 'RSM Name', key: 'rsm_emp_name', width: 22 },
  { header: 'RSM Position ID', key: 'rsm_alignment_id', width: 18 },
  { header: 'RSM Position Name', key: 'rsm_alignment_name', width: 22 },

  { header: 'CEGEDIM_CUSTOMER_ID', key: 'cegedim_customer_id', width: 18 },
  { header: 'DRL_CUSTOMER_OCE_ID', key: 'drl_customer_oce_id', width: 18 },
  { header: 'ATF_ID', key: 'atf_id', width: 14 },

  { header: 'AOP_Flag', key: 'aop_flag', width: 10 },
  { header: 'Doctor_name', key: 'doctor_name', width: 22 },
  { header: 'CLASSIFICATION_TYPE', key: 'classification_type', width: 18 },
  { header: 'SPECIALITY_DESC', key: 'speciality_desc', width: 18 },
  { header: 'Doctor Segment', key: 'segment_name', width: 18 },
  { header: 'Brand Segmentation', key: 'brand_segmentation', width: 20 },
  { header: 'Activity_Tagging', key: 'activitytagging', width: 18 },

  { header: 'TM_TOP_30_FLAG', key: 'tm_top_30_flag', width: 14 },
  { header: 'DIV_SUPER_CORE_FLAG', key: 'div_super_core_flag', width: 18 },
  { header: 'DIV_SUPER_CORE_STAR_FLAG', key: 'div_super_core_star_flag', width: 22 },
  { header: 'DIGICX_FLAG', key: 'digicx_flag', width: 12 },
  { header: 'READY_KARE_FLAG', key: 'ready_kare_flag', width: 14 },
  { header: 'CRM_DOC_FLAG', key: 'crm_doc_flag', width: 12 },
  { header: 'MEDVOL_FLAG', key: 'medvol_flag', width: 12 },
  { header: 'ASM_FOCUSED_FLAG', key: 'asm_focused_flag', width: 16 },
  { header: 'ASM_TOP_50_FLAG', key: 'asm_top_50_flag', width: 16 },
  { header: 'RSM_FOCUSED_FLAG', key: 'rsm_focused_flag', width: 16 },
  { header: 'RSM_TOP_50_FLAG', key: 'rsm_top_50_flag', width: 16 },
  { header: 'Phone number', key: 'phone_number', width: 16 },
  { header: 'Email', key: 'email', width: 24 },
  { header: 'State', key: 'state', width: 14 },
  { header: 'City', key: 'city', width: 14 },
  { header: 'Locality Name', key: 'locality_name', width: 18 },
  { header: 'Postal Code', key: 'postal_code', width: 12 },

  { header: 'Time Key', key: 'time_key', width: 16 },

  // { header: 'Super Core Plus Flag', key: 'super_core_plus_flag', width: 18 },
  // { header: 'Super Core Flag', key: 'super_core_flag', width: 16 },
  // { header: 'PV Addition Flag', key: 'pv_addition_flag', width: 16 },
  // { header: 'PV Frequency Flag', key: 'pv_frequency_flag', width: 16 },
  // { header: 'DSC Regain Flag', key: 'dsc_regain_flag', width: 16 },
  // { header: 'SOG Flag', key: 'sog_flag', width: 10 },
  // { header: 'SOG HVI Flag', key: 'sog_hvi_flag', width: 12 },
  // { header: 'Top 70 HCP Compliance', key: 'top_70_hcp_compliance', width: 20 },
  // { header: 'ASM Top N Flag', key: 'asm_top_n_flag', width: 14 },
];

const shapeRow = (row) => {
  const safe = row && typeof row === 'object' ? row : {};
  const shaped = {};
  for (const col of HCP_MASTERS_COLUMNS) {
    shaped[col.key] = safe[col.key] ?? '';
  }
  return shaped;
};

/**
 * Export HCP Masters report rows to a single-sheet Excel file.
 * Uses a stable, user-facing column schema.
 *
 * @param {Array<Object>} rows - HCP Masters MV rows
 * @returns {Promise<{ filePath: string, fileName: string }>}
 */
export const exportHcpMastersReportToExcel = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for HCP Masters Excel export');
  }

  return exportSingleSheetReportToExcel({
    rows,
    validationErrorMessage: 'Invalid data supplied for HCP Masters Excel export',
    fileNameSuffix: 'HCP_Masters',
    sheetName: 'HCP Masters',
    columns: HCP_MASTERS_COLUMNS,
    mapRow: shapeRow,
  });
};

const styleHeaderRow = (row) => {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Open Sans', size: 9 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5C2798' } };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });
  row.commit();
};

const addSheetTitleRows = (worksheet, sheetName, colSpan = 2) => {
  const titleRow = worksheet.addRow([sheetName]);
  worksheet.mergeCells(1, 1, 1, Math.max(1, colSpan));
  titleRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF5C2798' }, name: 'Open Sans', size: 12 };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });
  titleRow.commit();

  worksheet.addRow([]).commit(); // empty row 2
};

const setWorksheetColumnsNoHeader = (worksheet, columns = []) => {
  worksheet.columns = columns.map((c) => ({ key: c.key, width: c.width }));
};

const addStyledHeaderRow = (worksheet, columns = []) => {
  const headerRow = worksheet.addRow(columns.map((c) => c.header));
  styleHeaderRow(headerRow);
  return headerRow;
};

const normalizeGroupKey = (value) => {
  const str = value == null ? '' : String(value);
  const trimmed = str.trim();
  return trimmed === '' ? '' : trimmed;
};

const buildCountSummaryRows = (rows, { sourceKey, outKey, splitComma = false }) => {
  const counts = new Map();

  for (const row of Array.isArray(rows) ? rows : []) {
    const raw = row?.[sourceKey];

    if (!splitComma) {
      const k = normalizeGroupKey(raw);
      counts.set(k, (counts.get(k) || 0) + 1);
      continue;
    }

    const tokens = String(raw ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (tokens.length === 0) {
      const k = '';
      counts.set(k, (counts.get(k) || 0) + 1);
      continue;
    }

    // Avoid double-counting if a token appears twice for same doctor row
    for (const token of new Set(tokens)) {
      const k = normalizeGroupKey(token);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([k, total]) => ({ [outKey]: k, total_doctors: total }))
    .sort((a, b) => {
      if (b.total_doctors !== a.total_doctors) return b.total_doctors - a.total_doctors;
      return String(a[outKey]).localeCompare(String(b[outKey]));
    });
};

const appendTotalRow = (worksheet, summaryRows, labelKey) => {
  const total = summaryRows.reduce((sum, r) => sum + (Number(r?.total_doctors) || 0), 0);

  const row = worksheet.addRow({ [labelKey]: 'Total', total_doctors: total });
  row.eachCell((cell) => {
    cell.font = { ...(cell.font || {}), bold: true, name: 'Open Sans', size: 9 };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });
  row.commit();
};

const SUMMARY_COLUMNS = {
  segment: [
    { header: 'Doctor Segment', key: 'doctor_segment', width: 28 },
    { header: 'Total Doctors', key: 'total_doctors', width: 16 },
  ],
  brand: [
    { header: 'Brand Segmentation', key: 'brand_segmentation', width: 32 },
    { header: 'Total Doctors', key: 'total_doctors', width: 16 },
  ],
  activity: [
    { header: 'Activity_Tagging', key: 'activity_tagging', width: 32 },
    { header: 'Total Doctors', key: 'total_doctors', width: 16 },
  ],
};

/**
 * Export HCP Masters report as a 4-sheet Excel file:
 * 1) TM Doctors List (existing detailed export)
 * 2) Segment Summary
 * 3) Brand Segmentation Summary
 * 4) Activity Summary
 */
export const exportHcpMastersReportToExcelFourSheets = async (rows = []) => {
  if (!Array.isArray(rows)) {
    throw new Error('Invalid data supplied for HCP Masters Excel export');
  }

  const fileName = generateAstraReportFileName('HCP_Masters', undefined, '.xlsx');
  const filePath = path.join(process.cwd(), 'exports', fileName);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: filePath,
    useSharedStrings: false,
    useStyles: true,
  });

  // Sheet 1: TM Doctors List (keep current flow/columns)
  {
    const ws = workbook.addWorksheet('TM Doctors List', {
      views: [{ state: 'frozen', ySplit: 1, activeCell: 'A2', showGridLines: true }],
    });
    ws.columns = HCP_MASTERS_COLUMNS;
    styleHeaderRow(ws.getRow(1));
    for (const sourceRow of rows) {
      ws.addRow(shapeRow(sourceRow)).commit();
    }
    ws.commit();
  }

  // Sheet 2: Segment Summary (group by Doctor Segment)
  {
    const summaryRows = buildCountSummaryRows(rows, {
      sourceKey: 'segment_name',
      outKey: 'doctor_segment',
      splitComma: false,
    });

    const ws = workbook.addWorksheet('Segment Summary', {
      views: [{ state: 'frozen', ySplit: 3, activeCell: 'A4', showGridLines: true }],
    });
    setWorksheetColumnsNoHeader(ws, SUMMARY_COLUMNS.segment);
    addSheetTitleRows(ws, 'Segment Summary', SUMMARY_COLUMNS.segment.length);
    addStyledHeaderRow(ws, SUMMARY_COLUMNS.segment);
    appendTotalRow(ws, summaryRows, 'doctor_segment');
    ws.addRow({}).commit();
    for (const r of summaryRows) ws.addRow(r).commit();
    ws.commit();
  }

  // Sheet 3: Brand Segmentation Summary (group by Brand Segmentation; split comma values)
  {
    const summaryRows = buildCountSummaryRows(rows, {
      sourceKey: 'brand_segmentation',
      outKey: 'brand_segmentation',
      splitComma: true,
    });

    const ws = workbook.addWorksheet('Brand Segmentation Summary', {
      views: [{ state: 'frozen', ySplit: 3, activeCell: 'A4', showGridLines: true }],
    });
    setWorksheetColumnsNoHeader(ws, SUMMARY_COLUMNS.brand);
    addSheetTitleRows(ws, 'Brand Segmentation Summary', SUMMARY_COLUMNS.brand.length);
    addStyledHeaderRow(ws, SUMMARY_COLUMNS.brand);
    appendTotalRow(ws, summaryRows, 'brand_segmentation');
    ws.addRow({}).commit();
    for (const r of summaryRows) ws.addRow(r).commit();
    ws.commit();
  }

  // Sheet 4: Activity Summary (group by Activity_Tagging; split comma values)
  {
    const summaryRows = buildCountSummaryRows(rows, {
      sourceKey: 'activitytagging',
      outKey: 'activity_tagging',
      splitComma: true,
    });

    const ws = workbook.addWorksheet('Activity Summary', {
      views: [{ state: 'frozen', ySplit: 3, activeCell: 'A4', showGridLines: true }],
    });
    setWorksheetColumnsNoHeader(ws, SUMMARY_COLUMNS.activity);
    addSheetTitleRows(ws, 'Activity Summary', SUMMARY_COLUMNS.activity.length);
    addStyledHeaderRow(ws, SUMMARY_COLUMNS.activity);
    appendTotalRow(ws, summaryRows, 'activity_tagging');
    ws.addRow({}).commit();
    for (const r of summaryRows) ws.addRow(r).commit();
    ws.commit();
  }

  await workbook.commit();
  return { filePath, fileName };
};
