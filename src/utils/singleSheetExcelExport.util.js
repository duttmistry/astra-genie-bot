import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { generateAstraReportFileName } from './astra-report.util.js';

/**
 * Escape a CSV cell value (wrap in quotes if contains comma, newline, or double-quote; escape " as "")
 */
const escapeCsvCell = (value) => {
  if (value == null) return '';
  const str = String(value);
  const needsQuotes = /[",\r\n]/.test(str);
  if (!needsQuotes) return str;
  return `"${str.replace(/"/g, '""')}"`;
};

/**
 * Shared single-sheet Excel/CSV export helper for report utilities.
 * Handles:
 * - Input validation
 * - File name/path generation
 * - Exports directory creation
 * - XLSX: workbook/worksheet, purple header styling, row streaming
 * - CSV: same columns/headers and row mapping, RFC 4180-style output (ADMIN role)
 *
 * NOTE: Callers are responsible for providing:
 * - validationErrorMessage (report-specific)
 * - fileNameSuffix (used by generateAstraReportFileName)
 * - sheetName
 * - columns (ExcelJS column definitions: { header, key })
 * - mapRow (optional) to shape each row
 * - exportFormat: 'xlsx' (default) for other roles, 'csv' for ADMIN
 */
export const exportSingleSheetReportToExcel = async ({
  rows,
  validationErrorMessage,
  fileNameSuffix,
  sheetName,
  csvName,
  columns,
  mapRow,
  exportFormat = 'xlsx',
}) => {
  if (!Array.isArray(rows)) {
    throw new Error(validationErrorMessage || 'Invalid data supplied for Excel export');
  }

  const isCsv = exportFormat === 'csv';
  const extension = isCsv ? '.csv' : '.xlsx';
  const resolvedSuffix = isCsv ? csvName || fileNameSuffix : fileNameSuffix;
  const fileName = generateAstraReportFileName(resolvedSuffix, undefined, extension);
  const filePath = path.join(process.cwd(), 'exports', fileName);

  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  if (isCsv) {
    const headers = columns.map((col) => col.header);
    const keys = columns.map((col) => col.key);
    const writeStream = fs.createWriteStream(filePath, { encoding: 'utf8' });
    writeStream.write(headers.map(escapeCsvCell).join(',') + '\n');
    for (const sourceRow of rows) {
      const shaped = typeof mapRow === 'function' ? mapRow(sourceRow) : sourceRow;
      const values = keys.map((key) => escapeCsvCell(shaped?.[key]));
      writeStream.write(values.join(',') + '\n');
    }
    writeStream.end();
    await new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });
    return { filePath, fileName };
  }

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: filePath,
    useSharedStrings: false,
    useStyles: true,
  });

  // Freeze header row: pass views at worksheet creation (WorksheetWriter has read-only views, so cannot set later)
  const freezeHeaderView = { state: 'frozen', ySplit: 1, activeCell: 'A2', showGridLines: true };
  const worksheet = workbook.addWorksheet(sheetName, { views: [freezeHeaderView] });
  worksheet.columns = columns;

  const headerRow = worksheet.getRow(1);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Open Sans', size: 9 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF5C2798' },
    };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });
  headerRow.commit();

  for (const sourceRow of rows) {
    const excelRow = typeof mapRow === 'function' ? mapRow(sourceRow) : sourceRow;
    const added = worksheet.addRow(excelRow);
    added.commit();
  }

  await workbook.commit();

  return { filePath, fileName };
};

