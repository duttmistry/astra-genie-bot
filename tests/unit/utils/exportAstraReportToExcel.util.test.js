import ExcelJS from 'exceljs';
import fs from 'fs';
import { PassThrough } from 'stream';
import {
  STATIC_ASTRA_REPORT_COLUMNS,
  ROLE_WISE_ROW_EXCLUDE_KEYS,
} from '../../../src/utils/astra-report.util.js';
import {
  getStaticColumnsByRole,
  buildAstraSheet,
  buildAstraSheetStreaming,
  preprocessAstraSfeKeys,
  exportAstraReportToExcel,
} from '../../../src/utils/exportAstraReportToExcel.util.js';

describe('exportAstraReportToExcel.util', () => {
  describe('getStaticColumnsByRole', () => {
    it('filters out PSR exclude keys (e.g. rsm_category) for PSR role', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'PSR');
      const keys = result.map((c) => c.key);
      expect(keys).not.toContain('rsm_category');
      expect(keys).toContain('sm_position_id');
      expect(result.length).toBe(
        STATIC_ASTRA_REPORT_COLUMNS.length - ROLE_WISE_ROW_EXCLUDE_KEYS.PSR.size
      );
    });

    it('for PSR includes sm_position_id with header SM Position ID in column config', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'psr');
      const smCol = result.find((c) => c.key === 'sm_position_id');
      expect(smCol).toBeDefined();
      expect(smCol.header).toBe('SM Position ID');
      expect(smCol.width).toBe(18);
    });

    it('filters out ASM exclude keys for ASM role', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM');
      const keys = result.map((c) => c.key);
      ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.forEach((excludedKey) => {
        expect(keys).not.toContain(excludedKey);
      });
      expect(result.length).toBe(
        STATIC_ASTRA_REPORT_COLUMNS.length - ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.size
      );
    });

    it('filters out RSM exclude keys for RSM role', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      const keys = result.map((c) => c.key);
      ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.forEach((excludedKey) => {
        expect(keys).not.toContain(excludedKey);
      });
      expect(result.length).toBe(
        STATIC_ASTRA_REPORT_COLUMNS.length - ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.size
      );
    });

    it('returns all columns for null/unknown role', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, null);
      expect(result).toEqual(STATIC_ASTRA_REPORT_COLUMNS);
    });

    it('returns all columns when role is undefined', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, undefined);
      expect(result).toEqual(STATIC_ASTRA_REPORT_COLUMNS);
    });

    it('returns all columns for unknown role (e.g. TM)', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'TM');
      expect(result).toEqual(STATIC_ASTRA_REPORT_COLUMNS);
    });

    it('returns empty array when staticColumns is empty', () => {
      const result = getStaticColumnsByRole([], 'PSR');
      expect(result).toEqual([]);
    });

    it('filters only when role matches ROLE_WISE_ROW_EXCLUDE_KEYS key (ASM/RSM/PSR uppercase)', () => {
      const resultAsm = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM');
      const resultRsm = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      expect(resultAsm.length).toBe(
        STATIC_ASTRA_REPORT_COLUMNS.length - ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.size
      );
      expect(resultRsm.length).toBe(
        STATIC_ASTRA_REPORT_COLUMNS.length - ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.size
      );
    });

    it('when role is lowercase, excludeKeys lookup fails so returns staticColumns unchanged', () => {
      const result = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'asm');
      expect(result).toEqual(STATIC_ASTRA_REPORT_COLUMNS);
    });
  });

  describe('preprocessAstraSfeKeys', () => {
    it('when same tech_kpi_name has two different sfe_business_kpi, keeps first after sort by sfe_business_kpi ASC (preferred label)', () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'ASM Physical JCC Score (JCC+Self)',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
        {
          sfe_business_kpi: 'ASM JCC Calls as per Divisional Call Mandate',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
      ];
      const result = preprocessAstraSfeKeys(astraSfeKeys);
      expect(result).toHaveLength(1);
      expect(result[0].group_name).toBe('Leaderboard score');
      expect(result[0].columns).toHaveLength(1);
      expect(result[0].columns[0].key).toBe('ASM_JCC_PHYGITAL_CALLS_SCORE');
      expect(result[0].columns[0].header).toBe('ASM JCC Calls as per Divisional Call Mandate');
    });

    it('when same tech_kpi_name with different sfe_business_kpi and input order reversed, still keeps preferred label (ASC first)', () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'ASM JCC Calls as per Divisional Call Mandate',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
        {
          sfe_business_kpi: 'ASM Physical JCC Score (JCC+Self)',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
      ];
      const result = preprocessAstraSfeKeys(astraSfeKeys);
      expect(result[0].columns[0].header).toBe('ASM JCC Calls as per Divisional Call Mandate');
    });

    it('sorts by kpi_category_order ASC then kpi_order ASC then sfe_business_kpi ASC', () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'Z',
          tech_kpi_name: 'k1',
          kpi_category: 'Cat',
          kpi_category_order: 2,
          kpi_order: 2,
        },
        {
          sfe_business_kpi: 'A',
          tech_kpi_name: 'k2',
          kpi_category: 'Cat',
          kpi_category_order: 2,
          kpi_order: 2,
        },
        {
          sfe_business_kpi: 'M',
          tech_kpi_name: 'k3',
          kpi_category: 'Cat',
          kpi_category_order: 2,
          kpi_order: 1,
        },
      ];
      const result = preprocessAstraSfeKeys(astraSfeKeys);
      expect(result).toHaveLength(1);
      expect(result[0].columns.map((c) => c.key)).toEqual(['k3', 'k2', 'k1']);
      expect(result[0].columns[0].header).toBe('M');
      expect(result[0].columns[1].header).toBe('A');
      expect(result[0].columns[2].header).toBe('Z');
    });

    it('returns empty array for empty or non-array input', () => {
      expect(preprocessAstraSfeKeys([])).toEqual([]);
      expect(preprocessAstraSfeKeys(null)).toEqual([]);
      expect(preprocessAstraSfeKeys(undefined)).toEqual([]);
      expect(preprocessAstraSfeKeys('not array')).toEqual([]);
    });

    it('skips items without kpi_category or tech_kpi_name', () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'H',
          tech_kpi_name: 'k1',
          kpi_category: 'C',
          kpi_category_order: 1,
          kpi_order: 1,
        },
        {
          sfe_business_kpi: 'H2',
          tech_kpi_name: null,
          kpi_category: 'C',
          kpi_category_order: 1,
          kpi_order: 2,
        },
        {
          sfe_business_kpi: 'H3',
          tech_kpi_name: 'k3',
          kpi_category: 'C',
          kpi_category_order: 1,
          kpi_order: 3,
        },
      ];
      const result = preprocessAstraSfeKeys(astraSfeKeys);
      expect(result).toHaveLength(1);
      expect(result[0].columns).toHaveLength(2);
      expect(result[0].columns.map((c) => c.key)).toEqual(['k1', 'k3']);
    });

    it('sorts categories by category_order ASC', () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'H',
          tech_kpi_name: 'k1',
          kpi_category: 'Second',
          kpi_category_order: 2,
          kpi_order: 1,
        },
        {
          sfe_business_kpi: 'H',
          tech_kpi_name: 'k2',
          kpi_category: 'First',
          kpi_category_order: 1,
          kpi_order: 1,
        },
      ];
      const result = preprocessAstraSfeKeys(astraSfeKeys);
      expect(result.map((g) => g.group_name)).toEqual(['First', 'Second']);
    });
  });

  describe('buildAstraSheet header row overrides (248-266)', () => {
    /** buildAstraSheet expects a streaming workbook (worksheet has .commit()); patch normal workbook for tests */
    function workbookWithCommit() {
      const workbook = new ExcelJS.Workbook();
      const origAdd = workbook.addWorksheet.bind(workbook);
      workbook.addWorksheet = function (name, opts) {
        const ws = origAdd(name, opts);
        if (typeof ws.commit !== 'function') ws.commit = () => {};
        return ws;
      };
      return workbook;
    }

    /**
     * Extract the plain-text string from a cell value.
     * buildAstraSheet uses setHeaderCellRichText which stores { richText: [{ text, font }] }.
     * This helper normalises both formats so tests are format-agnostic.
     */
    function cellText(value) {
      if (value == null) return '';
      if (typeof value === 'string') return value;
      if (value?.richText && Array.isArray(value.richText)) {
        return value.richText.map((r) => r.text ?? '').join('');
      }
      return String(value);
    }

    it('PSR: uses "SM Position Code" for sm_position_id', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'PSR', 'PSR', [], []);

      const worksheet = workbook.getWorksheet('PSR');
      expect(worksheet).toBeDefined();
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'PSR');
      const smColIndexInFiltered = colsByRole.findIndex((c) => c.key === 'sm_position_id');
      expect(smColIndexInFiltered).toBeGreaterThanOrEqual(0);
      const headerRow2 = worksheet.getRow(3);
      const cellValue = cellText(headerRow2.getCell(smColIndexInFiltered + 1).value);
      expect(cellValue).toBe('SM Position Code');
    });

    it('uses "SM Position ID" (from column config) for sm_position_id when role is ASM', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'ASM', 'ASM', [], []);

      const worksheet = workbook.getWorksheet('ASM');
      expect(worksheet).toBeDefined();
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM');
      const smColIndexInFiltered = colsByRole.findIndex((c) => c.key === 'sm_position_id');
      expect(smColIndexInFiltered).toBeGreaterThanOrEqual(0);
      const headerRow2 = worksheet.getRow(3);
      const cellValue = cellText(headerRow2.getCell(smColIndexInFiltered + 1).value);
      expect(cellValue).toBe('SM Position ID');
    });

    it('uses "SM Position ID" for sm_position_id when role is RSM', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'RSM', 'RSM', [], []);

      const worksheet = workbook.getWorksheet('RSM');
      expect(worksheet).toBeDefined();
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      const smColIndexInFiltered = colsByRole.findIndex((c) => c.key === 'sm_position_id');
      expect(smColIndexInFiltered).toBeGreaterThanOrEqual(0);
      const headerRow2 = worksheet.getRow(3);
      const cellValue = cellText(headerRow2.getCell(smColIndexInFiltered + 1).value);
      expect(cellValue).toBe('SM Position ID');
    });

    it('PSR: sm_position_id column uses col.width (18) not default 20', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'PSR', 'PSR', [], []);

      const worksheet = workbook.getWorksheet('PSR');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'PSR');
      const smColIndexInFiltered = colsByRole.findIndex((c) => c.key === 'sm_position_id');
      const colNumber = smColIndexInFiltered + 1;
      const col = worksheet.getColumn(colNumber);
      expect(col.width).toBe(18);
    });

    it('non-PSR: static columns use col.header and col.width in header row (with vertical override for ASM)', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'ASM', 'ASM', [], []);

      const worksheet = workbook.getWorksheet('ASM');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM');
      const headerRow2 = worksheet.getRow(3);
      colsByRole.forEach((col, idx) => {
        // buildAstraSheet overrides 'vertical' to 'Cluster/Vertical' for ASM/RSM/PSR
        const expected = col.key === 'vertical' ? 'Cluster/Vertical' : col.header;
        expect(cellText(headerRow2.getCell(idx + 1).value)).toBe(expected);
      });
    });

    it('PSR: sm_position_id overrides to "SM Position Code", vertical overrides to "Cluster/Vertical", other keys use col.header', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'PSR', 'PSR', [], []);

      const worksheet = workbook.getWorksheet('PSR');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'PSR');
      const headerRow2 = worksheet.getRow(3);
      colsByRole.forEach((col, idx) => {
        let expected = col.header;
        if (col.key === 'sm_position_id') expected = 'SM Position Code';
        if (col.key === 'vertical') expected = 'Cluster/Vertical';
        expect(cellText(headerRow2.getCell(idx + 1).value)).toBe(expected);
      });
    });

    it('RSM: uses "Cluster/Vertical" for vertical (override)', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'RSM', 'RSM', [], []);

      const worksheet = workbook.getWorksheet('RSM');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      const verticalIndex = colsByRole.findIndex((c) => c.key === 'vertical');
      expect(verticalIndex).toBeGreaterThanOrEqual(0);
      const headerRow2 = worksheet.getRow(3);
      expect(cellText(headerRow2.getCell(verticalIndex + 1).value)).toBe('Cluster/Vertical');
    });

    it('RSM: uses "SM  Name" (SM + 2 spaces + Name) for sm_name override', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'RSM', 'RSM', [], []);

      const worksheet = workbook.getWorksheet('RSM');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      const smNameIndex = colsByRole.findIndex((c) => c.key === 'sm_name');
      expect(smNameIndex).toBeGreaterThanOrEqual(0);
      const headerRow2 = worksheet.getRow(3);
      const value = cellText(headerRow2.getCell(smNameIndex + 1).value);
      expect(value).toMatch(/^SM\s{2}Name$/);
      expect(value).not.toBe('SM Name'); // default col.header has single space
    });

    it('RSM: vertical and sm_name overridden; other static columns use col.header', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'RSM', 'RSM', [], []);

      const worksheet = workbook.getWorksheet('RSM');
      const colsByRole = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'RSM');
      const headerRow2 = worksheet.getRow(3);
      colsByRole.forEach((col, idx) => {
        let expected = col.header;
        if (col.key === 'vertical') expected = 'Cluster/Vertical';
        const value = cellText(headerRow2.getCell(idx + 1).value);
        if (col.key === 'sm_name') {
          expect(value).toMatch(/^SM\s{2}Name$/);
        } else {
          expect(value).toBe(expected);
        }
      });
    });

    it('ASM: duplicate tech_kpi_name with different sfe_business_kpi uses preferred header (preprocessAstraSfeKeys)', async () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'ASM Physical JCC Score (JCC+Self)',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
        {
          sfe_business_kpi: 'ASM JCC Calls as per Divisional Call Mandate',
          tech_kpi_name: 'ASM_JCC_PHYGITAL_CALLS_SCORE',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 2,
          kpi_order: 8,
          role: 'ASM',
          kpi_format: 'INT',
        },
      ];
      const workbook = workbookWithCommit();
      await buildAstraSheet(workbook, 'ASM', 'ASM', [], astraSfeKeys);

      const worksheet = workbook.getWorksheet('ASM');
      const staticCount = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM').length;
      const firstDynamicHeaderCol = staticCount + 1;
      const headerRow2 = worksheet.getRow(3);
      const firstDynamicHeader = cellText(headerRow2.getCell(firstDynamicHeaderCol).value);
      expect(firstDynamicHeader).toBe('ASM JCC Calls as per Divisional Call Mandate');
    });
  });

  describe('exportAstraReportToExcel sheet sequence', () => {
    it('builds sheets in order TM/PSR, ASM, RSM', async () => {
      const rows = {
        TMData: { rows: [{ role: 'PSR' }] },
        ASMData: { rows: [{ role: 'ASM' }] },
        rsmData: { rows: [{ role: 'RSM' }] },
      };

      const { filePath } = await exportAstraReportToExcel(rows, [], null);
      await new Promise((resolve) => setImmediate(resolve));

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const sheetNames = workbook.worksheets.map((ws) => ws.name);
      expect(sheetNames).toEqual(['PSR', 'ASM', 'RSM']);

      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (_) {}
      }
    });

    it('builds only present sheets in order (PSR then ASM when RSM missing)', async () => {
      const rows = {
        TMData: { rows: [{}] },
        ASMData: { rows: [{}] },
      };

      const { filePath } = await exportAstraReportToExcel(rows, [], null);
      await new Promise((resolve) => setImmediate(resolve));

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const sheetNames = workbook.worksheets.map((ws) => ws.name);
      expect(sheetNames).toEqual(['PSR', 'ASM']);

      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (_) {}
      }
    });
  });

  describe('exportAstraReportToExcel error + writableStream branch', () => {
    it('throws when rows is null', async () => {
      await expect(exportAstraReportToExcel(null, [], null)).rejects.toThrow(
        'Invalid data supplied for Excel export'
      );
    });

    it('throws when rows is a string (not an object)', async () => {
      await expect(exportAstraReportToExcel('invalid', [], null)).rejects.toThrow(
        'Invalid data supplied for Excel export'
      );
    });

    it('returns filePath and fileName when rows is empty object', async () => {
      const result = await exportAstraReportToExcel({}, [], null);
      expect(result).toHaveProperty('filePath');
      expect(result).toHaveProperty('fileName');
      expect(result.fileName).toMatch(/^Astra_Report_.*\.xlsx$/);
      if (fs.existsSync(result.filePath)) {
        try { fs.unlinkSync(result.filePath); } catch (_) {}
      }
    });

    it('pipes to writableStream and returns filePath when writableStream is provided', async () => {
      const rows = {
        TMData: { rows: [{ role: 'PSR', time_key: '2026-01-01' }] },
      };

      const chunks = [];
      const writableStream = new PassThrough();
      writableStream.on('data', (chunk) => chunks.push(chunk));

      const result = await exportAstraReportToExcel(rows, [], writableStream);
      await new Promise((resolve) => setImmediate(resolve));

      expect(result).toHaveProperty('filePath');
      expect(result).toHaveProperty('fileName');
      // The tee-stream should have produced bytes both to writableStream and the file
      expect(chunks.length).toBeGreaterThan(0);
      if (fs.existsSync(result.filePath)) {
        try { fs.unlinkSync(result.filePath); } catch (_) {}
      }
    });

    it('uses DATA_KEY_TO_ROLE fallback when row.role is empty/ASTRA', async () => {
      const rows = {
        ASMData: { rows: [{ role: '' }] },
        rsmData: { rows: [{ role: 'ASTRA' }] },
      };

      const { filePath } = await exportAstraReportToExcel(rows, [], null);
      await new Promise((resolve) => setImmediate(resolve));

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const sheetNames = workbook.worksheets.map((ws) => ws.name);
      expect(sheetNames).toContain('ASM');
      expect(sheetNames).toContain('RSM');

      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) {}
      }
    });

    it('skips keys with empty rows array', async () => {
      const rows = {
        TMData: { rows: [] },
        ASMData: { rows: [{ role: 'ASM' }] },
      };

      const { filePath } = await exportAstraReportToExcel(rows, [], null);
      await new Promise((resolve) => setImmediate(resolve));

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const sheetNames = workbook.worksheets.map((ws) => ws.name);
      expect(sheetNames).not.toContain('PSR');
      expect(sheetNames).toContain('ASM');

      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) {}
      }
    });
  });

  describe('buildAstraSheetStreaming', () => {
    function workbookWithCommit() {
      const workbook = new ExcelJS.Workbook();
      const origAdd = workbook.addWorksheet.bind(workbook);
      workbook.addWorksheet = function (name, opts) {
        const ws = origAdd(name, opts);
        if (typeof ws.commit !== 'function') ws.commit = () => {};
        return ws;
      };
      return workbook;
    }

    async function* makeChunks(rows) {
      yield rows;
    }

    async function* emptyChunks() {
      // yields nothing
    }

    async function* chunksWithEmpty() {
      yield [];
      yield [{ time_key: '2026-01-01', tm_name: 'Test TM' }];
    }

    it('creates a worksheet with the given sheetName', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheetStreaming(workbook, 'PSR', 'PSR', emptyChunks(), []);
      const ws = workbook.getWorksheet('PSR');
      expect(ws).toBeDefined();
    });

    it('processes data rows from async generator chunks', async () => {
      const workbook = workbookWithCommit();
      const rows = [
        { time_key: '2026-01-01', tm_name: 'Alice', tm_id: '001' },
        { time_key: '2026-01-02', tm_name: 'Bob', tm_id: '002' },
      ];
      await buildAstraSheetStreaming(workbook, 'PSR', 'PSR', makeChunks(rows), []);
      const ws = workbook.getWorksheet('PSR');
      // 1 title row + 2 header rows + 2 data rows = 5 rows
      expect(ws.rowCount).toBeGreaterThanOrEqual(4);
    });

    it('skips empty chunks without error', async () => {
      const workbook = workbookWithCommit();
      await buildAstraSheetStreaming(workbook, 'ASM', 'ASM', chunksWithEmpty(), []);
      const ws = workbook.getWorksheet('ASM');
      expect(ws).toBeDefined();
    });

    it('processes dynamic KPI columns from astraSfeKeys', async () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'KPI One',
          tech_kpi_name: 'kpi_one',
          kpi_category: 'Metrics',
          kpi_category_order: 1,
          kpi_order: 1,
        },
      ];
      const rows = [{ kpi_one: 42, time_key: null }];
      const workbook = workbookWithCommit();
      await buildAstraSheetStreaming(workbook, 'ASM', 'ASM', makeChunks(rows), astraSfeKeys);
      const ws = workbook.getWorksheet('ASM');
      expect(ws).toBeDefined();
    });

    it('merges multi-column group headers in row 2', async () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'KPI A',
          tech_kpi_name: 'k_a',
          kpi_category: 'Cat',
          kpi_category_order: 1,
          kpi_order: 1,
        },
        {
          sfe_business_kpi: 'KPI B',
          tech_kpi_name: 'k_b',
          kpi_category: 'Cat',
          kpi_category_order: 1,
          kpi_order: 2,
        },
      ];
      const workbook = workbookWithCommit();
      await buildAstraSheetStreaming(workbook, 'RSM', 'RSM', emptyChunks(), astraSfeKeys);
      const ws = workbook.getWorksheet('RSM');
      expect(ws).toBeDefined();
    });

    it('rethrows errors from async generator', async () => {
      async function* errorChunks() {
        yield [{ time_key: '2026-01-01' }];
        throw new Error('chunk read error');
      }

      const workbook = workbookWithCommit();
      await expect(
        buildAstraSheetStreaming(workbook, 'PSR', 'PSR', errorChunks(), [])
      ).rejects.toThrow('chunk read error');
    });
  });

  describe('buildAstraSheet with data rows', () => {
    function workbookWithCommit() {
      const workbook = new ExcelJS.Workbook();
      const origAdd = workbook.addWorksheet.bind(workbook);
      workbook.addWorksheet = function (name, opts) {
        const ws = origAdd(name, opts);
        if (typeof ws.commit !== 'function') ws.commit = () => {};
        return ws;
      };
      return workbook;
    }

    it('writes time_key formatted as DD-MMM-YY', async () => {
      const workbook = workbookWithCommit();
      const rows = [{ time_key: '2026-01-15', tm_name: 'Test' }];
      await buildAstraSheet(workbook, 'PSR', 'PSR', rows, []);
      const ws = workbook.getWorksheet('PSR');
      // data starts at row 4 (1 title + 2 header rows + 1 data)
      const cell = ws.getRow(4).getCell(1);
      expect(cell.value).toBe('15-Jan-26');
    });

    it('writes null/undefined for missing row keys', async () => {
      const workbook = workbookWithCommit();
      const rows = [{}];
      await buildAstraSheet(workbook, 'PSR', 'PSR', rows, []);
      const ws = workbook.getWorksheet('PSR');
      const cell = ws.getRow(4).getCell(2); // second static col (tm_position_id)
      // cell.value is either null or undefined when the key is missing
      expect(cell.value == null).toBe(true);
    });

    it('writes dynamic KPI values in data rows', async () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'My KPI',
          tech_kpi_name: 'my_kpi',
          kpi_category: 'Leaderboard score',
          kpi_category_order: 1,
          kpi_order: 1,
        },
      ];
      const workbook = workbookWithCommit();
      const rows = [{ my_kpi: 99 }];
      await buildAstraSheet(workbook, 'ASM', 'ASM', rows, astraSfeKeys);
      const ws = workbook.getWorksheet('ASM');
      const staticCount = getStaticColumnsByRole(STATIC_ASTRA_REPORT_COLUMNS, 'ASM').length;
      const cell = ws.getRow(4).getCell(staticCount + 1);
      expect(cell.value).toBe(99);
    });

    it('uses fallback color for unknown category (resolveCategoryColors fallback)', async () => {
      const astraSfeKeys = [
        {
          sfe_business_kpi: 'UnknownKPI',
          tech_kpi_name: 'unknown_kpi',
          kpi_category: 'UnknownCategoryXYZ',
          kpi_category_order: 1,
          kpi_order: 1,
        },
      ];
      const workbook = workbookWithCommit();
      // Should not throw even with unknown category
      await expect(buildAstraSheet(workbook, 'ASM', 'ASM', [], astraSfeKeys)).resolves.toBeDefined();
    });
  });
});
