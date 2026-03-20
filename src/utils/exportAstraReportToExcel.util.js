/**
 * ===============================================================
 *  ASTRA REPORT – EXCEL EXPORT UTILITY
 * ===============================================================
 * Features:
 * - Multi-sheet role-wise Excel export (ExcelJS)
 * - Static + dynamic grouped headers
 * - Category-based header color coding
 * - Dynamic fallback colors for unmapped categories
 * - Duplicate KPI protection
 * - Robust error handling
 * - Frozen headers + filters
 *
 * NOTE:
 * - Business logic is unchanged
 * - Refactored only for safety, clarity & maintainability
 * ===============================================================
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import {
  formatDateDDMMMYY,
  generateAstraReportFileName,
  groupKpisByRole,
  ROLE_WISE_ROW_EXCLUDE_KEYS,
  STATIC_ASTRA_REPORT_COLUMNS,
} from './astra-report.util.js';
import { PassThrough } from 'stream';

//#region [COLOR CONFIGURATION]

/**
 * Static header background color (hex without #)
 */
const STATIC_HEADER_COLOR = 'DFDFDF';

/**
 * Explicit category → color mapping
 */
const CATEGORY_COLORS = {
  'Leaderboard score': { category: 'C65911', header: 'C65911' },
  'Leaderboard Metrics': { category: '00B050', header: '00B050' },
  Data: { category: '7030A0', header: '7030A0' },
  Digital: { category: '4BACC6', header: '4BACC6' },
  'Physical + Digital': { category: '548235', header: '548235' },
  Metrics: { category: '203764', header: '203764' },
  'Sales Information': { category: '808080', header: '808080' },
  Adoption: { category: '3366FF', header: '3366FF' },
};

//#endregion [COLOR CONFIGURATION]

//#region [COLOR HELPERS]

/**
 * Convert HEX → ExcelJS ARGB
 */
const toArgb = (hex) => {
  if (!hex) return 'FFD9D9D9';
  const clean = String(hex).replace('#', '').toUpperCase();
  return clean.length === 6 ? `FF${clean}` : clean;
};

/**
 * Resolve colors for category
 * - Uses CATEGORY_COLORS if exists
 * - Otherwise generates deterministic fallback color
 */
const resolveCategoryColors = (category = '') => {
  if (CATEGORY_COLORS[category]) {
    return CATEGORY_COLORS[category];
  }

  // Deterministic hash → hex color
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }

  const hex = Math.abs(hash).toString(16).padStart(6, '0').slice(0, 6).toUpperCase();

  return {
    category: hex,
    header: hex,
  };
};

//#endregion [COLOR HELPERS]

//#region [HEADER TEXT NORMALIZATION]

/**
 * Pass header text through unchanged so Excel formulas like =A2=B2 match (same characters, including spaces).
 * Headers use normal space (U+0020); numFmt '@' and rich text are still applied for display.
 */
const normalizeHeaderDisplayText = (s) => {
  if (s == null || typeof s !== 'string') return '';
  return String(s);
};

//#endregion [HEADER TEXT NORMALIZATION]

//#region [CELL STYLING HELPERS]

/**
 * Set header cell value as rich text so latest Excel preserves spacing (same as WPS).
 */
const setHeaderCellRichText = (cell, text, fontColor = '000000') => {
  if (!cell || text == null) return;
  const str = typeof text === 'string' ? text : String(text);
  cell.value = {
    richText: [
      {
        font: { name: 'Open Sans', size: 9, bold: true, color: { argb: toArgb(fontColor) } },
        text: str,
      },
    ],
  };
};

/**
 * Apply common header styling.
 * numFmt '@' = Text format so Excel does not trim spaces.
 */
const applyHeaderStyle = (cell, fillColor, fontColor = '000000', isStaticHeader = false) => {
  if (!cell) return;

  cell.numFmt = '@';
  cell.alignment = {
    vertical: isStaticHeader ? 'bottom' : 'middle',
    horizontal: 'center',
    wrapText: true,
  };

  cell.font = {
    name: 'Open Sans',
    size: 9,
    bold: true,
    color: { argb: toArgb(fontColor) },
  };

  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(fillColor) },
  };

  cell.border = {
    left: { style: 'thin' },
    right: { style: 'thin' },
    bottom: { style: 'thin' },
  };
};

//#endregion [CELL STYLING HELPERS]

//#region [MAIN EXPORT FUNCTION]

/**
 * Export Astra report to Excel (multi-sheet) using ExcelJS streaming writer.
 * This keeps memory usage low even for very large datasets.
 */

export const exportAstraReportToExcel = async (rows, astraSfeKeys = [], writableStream = null) => {
  if (!rows || typeof rows !== 'object') {
    throw new Error('Invalid data supplied for Excel export');
  }

  // Prepare file path in /exports folder
  const fileName = generateAstraReportFileName('Astra_Report');
  const filePath = path.join(process.cwd(), 'exports', fileName);

  // Ensure the exports directory exists
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  // Create a write stream for saving the file
  const fileWriteStream = fs.createWriteStream(filePath);

  let excelStream;

  if (writableStream) {
    // If writableStream is provided (HTTP response), use PassThrough to tee to both file and response
    const teeStream = new PassThrough();

    // Pipe to the HTTP response but keep manual control of when the response ends
    teeStream.pipe(writableStream, { end: false });

    // Pipe to the file writer so a copy is stored under /exports
    teeStream.pipe(fileWriteStream);

    excelStream = teeStream;
  } else {
    // If no writableStream (background job), just write to file
    excelStream = fileWriteStream;
  }

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: excelStream,
    useSharedStrings: false,
    useStyles: true,
  });

  const astraSfeKeysRoleWise = await groupKpisByRole(astraSfeKeys);

  /** Map data key to sheet role when row.role is missing (MV rows may not have role column) */
  const DATA_KEY_TO_ROLE = { ASMData: 'ASM', rsmData: 'RSM', TMData: 'PSR' };

  /** Sheet sequence: TM/PSR first, then ASM, then RSM */
  const SHEET_ORDER = ['TMData', 'ASMData', 'rsmData'];

  for (const key of SHEET_ORDER) {
    if (!rows[key]?.rows?.length) continue;

    const roleFromRow = rows[key].rows[0]?.role;
    const role =
      roleFromRow &&
      String(roleFromRow).trim() !== '' &&
      String(roleFromRow).toUpperCase() !== 'ASTRA'
        ? roleFromRow
        : DATA_KEY_TO_ROLE[key] || 'Astra';

    await buildAstraSheet(
      workbook,
      role,
      role,
      rows[key].rows,
      astraSfeKeysRoleWise?.[role?.toUpperCase()] || []
    );
  }

  await workbook.commit();

  // Close streams appropriately
  if (writableStream) {
    // If using PassThrough (tee stream), close it
    excelStream.end();

    // Ensure the writable stream is closed so the client receives the full file
    if (!writableStream.writableEnded && !writableStream.destroyed) {
      writableStream.end();
    }
  } else {
    // If just writing to file, close the file stream
    fileWriteStream.end();
  }

  return { filePath, fileName };
};

//#endregion [MAIN EXPORT FUNCTION]

//#region [SHEET BUILDER]

/**
 * Build a single Astra worksheet.
 * Compatible with both normal and streaming workbooks.
 */
export const buildAstraSheet = async (workbook, sheetName, role, rows = [], astraSfeKeys = []) => {
  const STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE = getStaticColumnsByRole(
    STATIC_ASTRA_REPORT_COLUMNS,
    role
  );
  console.time('buildAstraSheet');
  console.timeLog('buildAstraSheet');

  const worksheet = workbook.addWorksheet(sheetName, {
    // In streaming mode, worksheet views are read-only after creation
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  /* ---------- TITLE ROW ---------- */
  const titleRow = worksheet.addRow([`${role} - MTD - Detailed Export`]);
  worksheet.mergeCells(1, 1, 1, 50);

  const titleCell = worksheet.getCell(1, 1);
  titleCell.font = {
    name: 'Open Sans',
    size: 14,
    bold: true,
    color: { argb: 'FF5C2798' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  titleRow.commit();

  /* ---------- HEADER ROWS ---------- */
  const headerRow1 = [];
  const headerRow2 = [];

  STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.forEach((col) => {
    if (col.key === 'sm_position_id' && role?.toUpperCase() === 'PSR') {
      headerRow1.push('');
      headerRow2.push(normalizeHeaderDisplayText('SM Position Code'));
      worksheet.getColumn(headerRow2.length).width = col.width || 20;
    } else if (
      col.key === 'vertical' &&
      (role?.toUpperCase() === 'RSM' ||
        role?.toUpperCase() === 'ASM' ||
        role?.toUpperCase() === 'PSR')
    ) {
      headerRow1.push('');
      headerRow2.push(normalizeHeaderDisplayText('Cluster/Vertical'));
      worksheet.getColumn(headerRow2.length).width = col.width || 20;
    } else if (col.key === 'sm_name' && role?.toUpperCase() === 'RSM') {
      headerRow1.push('');
      headerRow2.push(normalizeHeaderDisplayText('SM  Name'));
      worksheet.getColumn(headerRow2.length).width = col.width || 20;
    } else {
      headerRow1.push('');
      headerRow2.push(normalizeHeaderDisplayText(col.header));
      worksheet.getColumn(headerRow2.length).width = col.width || 20;
    }
  });

  let colIndex = STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.length + 1;
  const DYNAMIC_COLUMNS = preprocessAstraSfeKeys(astraSfeKeys);

  DYNAMIC_COLUMNS.forEach((group) => {
    group.columns.forEach((col) => {
      headerRow1.push(normalizeHeaderDisplayText(group.group_name));
      headerRow2.push(normalizeHeaderDisplayText(col.header));
      worksheet.getColumn(colIndex).width = 30;
      colIndex++;
    });
  });

  const header1 = worksheet.addRow(headerRow1); // row 2
  const header2 = worksheet.addRow(headerRow2); // row 3

  /* ---------- MERGES & HEADER STYLING (before committing header rows) ---------- */
  // 1) Static columns: set rich text + style Row 2..3 (preserves leading/trailing space in latest Excel)
  STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.forEach((_, idx) => {
    const col = idx + 1;
    setHeaderCellRichText(worksheet.getCell(2, col), headerRow1[col - 1], '000000');
    setHeaderCellRichText(worksheet.getCell(3, col), headerRow2[col - 1], '000000');
    applyHeaderStyle(worksheet.getCell(2, col), STATIC_HEADER_COLOR, '000000', true);
    applyHeaderStyle(worksheet.getCell(3, col), STATIC_HEADER_COLOR, '000000', true);
  });

  // 2) Dynamic groups: merge group name across columns on Row 2 and style Row 2 & Row 3 cells
  let dynMergeIndex = STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.length + 1;
  DYNAMIC_COLUMNS.forEach((group) => {
    const colors = resolveCategoryColors(group.group_name);
    const startCol = dynMergeIndex;
    for (let i = 0; i < group.columns.length; i++) {
      setHeaderCellRichText(worksheet.getCell(3, dynMergeIndex), headerRow2[dynMergeIndex - 1], 'FFFFFF');
      applyHeaderStyle(worksheet.getCell(3, dynMergeIndex), colors.header, 'FFFFFF');
      dynMergeIndex++;
    }
    const endCol = dynMergeIndex - 1;
    if (startCol <= endCol) {
      worksheet.mergeCells(2, startCol, 2, endCol);
      setHeaderCellRichText(worksheet.getCell(2, startCol), headerRow1[startCol - 1], 'FFFFFF');
      applyHeaderStyle(worksheet.getCell(2, startCol), colors.header, 'FFFFFF');
    }
  });

  // Now commit header rows
  header1.commit();
  header2.commit();

  /* ---------- DATA ROWS ---------- */
  for (const row of rows) {
    const addedRow = worksheet.addRow([]);

    let colCursor = 1;

    // Static columns (usually STRING / DATE)
    for (const c of STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE) {
      const cell = addedRow.getCell(colCursor++);
      if (c.key === 'time_key') {
        cell.value = formatDateDDMMMYY(row?.[c.key]);
      } else {
        cell.value = row?.[c.key];
      }
    }

    // Dynamic KPI columns (TYPE-DRIVEN)
    for (const g of DYNAMIC_COLUMNS) {
      for (const c of g.columns) {
        const cell = addedRow.getCell(colCursor++);
        cell.value = row?.[c.key];
      }
    }

    addedRow.commit();
  }

  /* ---------- UX ---------- */
  worksheet.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3, column: worksheet.columnCount },
  };

  worksheet.commit();
  return worksheet;
};
/**
 * Build a single Astra worksheet using streaming data source.
 * Processes rows in chunks as they arrive from the database,
 * preventing OOM with large datasets (23k+ rows).
 */
export const buildAstraSheetStreaming = async (
  workbook,
  sheetName,
  role,
  rowChunks,
  astraSfeKeys = []
) => {
  const STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE = getStaticColumnsByRole(
    STATIC_ASTRA_REPORT_COLUMNS,
    role
  );

  const worksheet = workbook.addWorksheet(sheetName);

  /* ---------- TITLE ROW ---------- */
  worksheet.addRow([`${role} - MTD - Detailed Export`]);
  worksheet.mergeCells(1, 1, 1, 50);

  const titleCell = worksheet.getCell(1, 1);
  titleCell.font = {
    name: 'Open Sans',
    size: 14,
    bold: true,
    color: { argb: 'FF5C2798' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

  /* ---------- HEADER ROWS (normalize so latest Excel shows same as WPS, e.g. " % Skillmap Filled") ---------- */
  const headerRow1 = [];
  const headerRow2 = [];

  STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.forEach((col) => {
    headerRow1.push(normalizeHeaderDisplayText(col.header));
    headerRow2.push('');
    worksheet.getColumn(headerRow1.length).width = col.width || 20;
  });

  let colIndex = STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.length + 1;
  // Create a copy to avoid any potential modification issues
  const DYNAMIC_COLUMNS = [...preprocessAstraSfeKeys(astraSfeKeys)];

  DYNAMIC_COLUMNS.forEach((group) => {
    const startCol = colIndex;

    group.columns.forEach((col) => {
      headerRow1.push(normalizeHeaderDisplayText(group.group_name));
      headerRow2.push(normalizeHeaderDisplayText(col.header));
      worksheet.getColumn(colIndex).width = 30;
      colIndex++;
    });

    if (startCol < colIndex - 1) {
      worksheet.mergeCells(2, startCol, 2, colIndex - 1);
    }
  });

  worksheet.addRow(headerRow1);
  worksheet.addRow(headerRow2);

  /* ---------- HEADER STYLING (rich text + numFmt so latest Excel preserves leading/trailing space) ---------- */
  STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.forEach((_, idx) => {
    const col = idx + 1;
    worksheet.mergeCells(3, col, 4, col);
    setHeaderCellRichText(worksheet.getCell(3, col), headerRow1[col - 1], '000000');
    setHeaderCellRichText(worksheet.getCell(4, col), headerRow2[col - 1], '000000');
    applyHeaderStyle(worksheet.getCell(3, col), STATIC_HEADER_COLOR, '000000', true);
    applyHeaderStyle(worksheet.getCell(4, col), STATIC_HEADER_COLOR, '000000', true);
  });

  let dynCol = STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.length + 1;

  DYNAMIC_COLUMNS.forEach((group) => {
    const colors = resolveCategoryColors(group.group_name);

    group.columns.forEach(() => {
      setHeaderCellRichText(worksheet.getCell(3, dynCol), headerRow1[dynCol - 1], 'FFFFFF');
      setHeaderCellRichText(worksheet.getCell(4, dynCol), headerRow2[dynCol - 1], 'FFFFFF');
      applyHeaderStyle(worksheet.getCell(3, dynCol), colors.header, 'FFFFFF');
      applyHeaderStyle(worksheet.getCell(4, dynCol), colors.header, 'FFFFFF');
      dynCol++;
    });
  });

  /* ---------- DATA ROWS (STREAMING MODE) ---------- */
  // Reuse font object to avoid creating millions of objects
  const DATA_FONT = { name: 'Open Sans', size: 9 };
  const BATCH_SIZE = 200; // Process 200 rows, then allow GC
  let processedCount = 0;

  // Process chunks as they arrive from database
  // Use try-finally to ensure generator is properly closed
  try {
    for await (const chunk of rowChunks) {
      if (!Array.isArray(chunk) || chunk.length === 0) continue;

      // Process each row in the chunk
      for (const row of chunk) {
        const rowData = [];

        // Static columns
        STATIC_ASTRA_REPORT_COLUMNS_BY_ROLE.forEach((c) => {
          rowData.push(row?.[c.key] ?? null);
        });

        // Dynamic KPI columns
        DYNAMIC_COLUMNS.forEach((g) =>
          g.columns.forEach((c) => {
            rowData.push(row?.[c.key] ?? null);
          })
        );

        // Add row with data array
        const addedRow = worksheet.addRow(rowData);
        addedRow.font = DATA_FONT;

        processedCount++;

        // Periodically trigger GC to prevent memory buildup
        if (processedCount % BATCH_SIZE === 0 && global.gc) {
          await new Promise((resolve) => setImmediate(resolve));
          global.gc();
        }
      }

      // Clear chunk reference immediately after processing
      // This is critical - we don't keep chunks in memory
      // Note: chunk is const, so we can't reassign it, but we can clear its contents
      // The chunk will be garbage collected after the loop iteration
    }
  } catch (error) {
    // Log error for debugging
    console.error('Error processing streaming chunks:', error);
    throw error;
  }

  // Final GC hint
  if (global.gc) {
    await new Promise((resolve) => setImmediate(resolve));
    global.gc();
  }

  /* ---------- UX ---------- */
  // Note: WorksheetWriter doesn't support setting views (read-only property)
  worksheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: worksheet.columnCount },
  };

  // For streaming writer, we must commit the worksheet when done
  if (typeof worksheet.commit === 'function') {
    worksheet.commit();
  }

  return worksheet;
};

//#endregion [SHEET BUILDER]

//#region [KPI PREPROCESSOR]

/**
 * Preprocess Astra SFE KPI keys (used per-role for RSM, ASM, PSR sheets).
 * - Group by category (kpi_category)
 * - Sort categories by kpi_category_order ASC
 * - Within category:
 *   1) Sort by kpi_category_order ASC, kpi_order ASC (primary)
 *   2) Tiebreaker: when orders match, sort by sfe_business_kpi ASC
 *   3) Same tech_kpi_name with different sfe_business_kpi (e.g. same key, different labels):
 *      keep the first after sort so the preferred label wins (e.g. "ASM JCC Calls as per Divisional Call Mandate")
 * - Distinct by tech_kpi_name after sort so one column per key per category, with chosen header
 */
export const preprocessAstraSfeKeys = (astraSfeKeys = []) => {
  try {
    if (!Array.isArray(astraSfeKeys)) return [];

    const categoryMap = {};

    // Push all rows (do not dedupe by tech_kpi_name yet — we need to sort then pick first per key)
    astraSfeKeys.forEach((item) => {
      if (!item?.kpi_category || !item?.tech_kpi_name) return;

      const category = item.kpi_category;
      const key = item.tech_kpi_name;
      const rawCatOrder = Number(item.kpi_category_order);
      const rawKpiOrder = Number(item.kpi_order);
      const kpiCategoryOrder = Number.isFinite(rawCatOrder) ? rawCatOrder : 999;
      const kpiOrder = Number.isFinite(rawKpiOrder) ? rawKpiOrder : 999;
      const sfeBusinessKpi = (item.sfe_business_kpi || key || '').toString();

      if (!categoryMap[category]) {
        categoryMap[category] = {
          group_name: category,
          category_order: kpiCategoryOrder,
          columns: [],
        };
      }

      categoryMap[category].columns.push({
        header: item.sfe_business_kpi || key,
        key,
        order: kpiOrder,
        sfe_business_kpi: sfeBusinessKpi,
        kpi_category_order: kpiCategoryOrder,
      });
    });

    const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 999);
    const sfeStr = (c) =>
      String(c.sfe_business_kpi ?? c.header ?? '')
        .trim()
        .toLowerCase();

    return Object.values(categoryMap)
      .map((g) => {
        // 1) Primary sort: kpi_category_order ASC, kpi_order ASC
        // 2) Tiebreaker: when both orders match, sort by sfe_business_kpi ASC (so preferred label is first)
        g.columns.sort((a, b) => {
          const cmpCat = num(a.kpi_category_order) - num(b.kpi_category_order);
          if (cmpCat !== 0) return cmpCat;
          const cmpOrder = num(a.order) - num(b.order);
          if (cmpOrder !== 0) return cmpOrder;
          return sfeStr(a).localeCompare(sfeStr(b), 'en', { numeric: true });
        });
        // 3) Same tech_kpi_name with different sfe_business_kpi: keep first (chosen header) per tech_kpi_name
        const seenKeys = new Set();
        g.columns = g.columns.filter((col) => {
          if (seenKeys.has(col.key)) return false;
          seenKeys.add(col.key);
          return true;
        });
        g.columns = g.columns.map(({ header, key, order }) => ({ header, key, order }));
        return g;
      })
      .sort((a, b) => num(a.category_order) - num(b.category_order));
  } catch (err) {
    console.error('preprocessAstraSfeKeys failed:', err);
    return [];
  }
};

//#endregion [KPI PREPROCESSOR]

//#region [Filter STATIC_ASTRA_REPORT_COLUMNS by role]
/**
 * Filter STATIC_ASTRA_REPORT_COLUMNS by role
 *
 * @param {Array<Object>} staticColumns
 * @param {string} role
 * @returns {Array<Object>}
 */
export const getStaticColumnsByRole = (staticColumns = [], role) => {
  if (
    role?.toUpperCase() === 'ASM' ||
    role?.toUpperCase() === 'RSM' ||
    role?.toUpperCase() === 'PSR'
  ) {
    const excludeKeys = ROLE_WISE_ROW_EXCLUDE_KEYS[role];

    if (!excludeKeys) return staticColumns;

    return staticColumns.filter((col) => !excludeKeys.has(col.key));
  } else {
    return staticColumns;
  }
};

//#endregion [Filter STATIC_ASTRA_REPORT_COLUMNS by role]

//#region [Export Key type]

/**
 * Build KPI key → data type map
 * NOTE: Currently unused - removed to optimize memory
 * Can be re-enabled if type-specific formatting is needed in the future
 */
// eslint-disable-next-line no-unused-vars
const buildKpiTypeMap = (astraSfeKeys = []) => {
  const map = {};

  astraSfeKeys.forEach((kpi) => {
    if (kpi.tech_kpi_name && kpi.kpi_format) {
      map[kpi.tech_kpi_name] = kpi.kpi_format;
    }
  });

  return map;
};

/**
 * Normalize value & apply Excel format per cell
 * NOTE: Currently unused - removed to optimize memory (avoiding per-cell object creation)
 * Can be re-enabled if type-specific formatting is needed in the future
 */
// eslint-disable-next-line no-unused-vars
const setCellValueByType = (cell, value, type) => {
  if (value === null || value === undefined || value === '') {
    cell.value = '';
    return;
  }

  switch (type) {
    case 'INT':
      cell.value = Number(value);
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.INT;
      break;

    case 'DECIMAL':
      cell.value = Number(value);
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.DECIMAL;
      break;

    case 'SALES':
      cell.value = Number(value);
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.SALES;
      break;

    case 'PERCENT':
      // Handle "86.5%" or "0.865"
      cell.value =
        typeof value === 'string' && value.includes('%')
          ? Number(value.replace('%', '')) / 100
          : Number(value);
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.PERCENT;
      break;

    case 'DATE':
      cell.value = new Date(value);
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.DATE;
      break;

    case 'STRING':
    default:
      cell.value = value;
      cell.numFmt = EXCEL_NUM_FORMAT_BY_TYPE.STRING;
  }
};

/**
 * Excel formats per data type
 */
const EXCEL_NUM_FORMAT_BY_TYPE = {
  DECIMAL: '0.00',
  SALES: '#,##0.00',
  PERCENT: '0.00%',
  INT: '0',
  DATE: 'dd-mmm-yyyy',
  STRING: '@',
};

//#endregion [Export Key type]
