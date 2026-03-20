import { jest } from '@jest/globals';

const UTIL_PATH = '../../../src/utils/exportHcpMastersReportToExcel.util.js';

describe('exportHcpMastersReportToExcel.util (four sheets)', () => {
  test('exportHcpMastersReportToExcel delegates to exportSingleSheetReportToExcel', async () => {
    jest.resetModules();
    const exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: '/exports/HCP_Masters.xlsx',
      fileName: 'HCP_Masters.xlsx',
    });

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    const { exportHcpMastersReportToExcel } = await import(UTIL_PATH);
    const rows = [{ doctor_name: 'Dr X' }];
    const result = await exportHcpMastersReportToExcel(rows);

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledTimes(1);
    expect(exportSingleSheetReportToExcelMock.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        rows,
        fileNameSuffix: 'HCP_Masters',
        sheetName: 'HCP Masters',
      })
    );
    expect(result).toEqual({
      filePath: '/exports/HCP_Masters.xlsx',
      fileName: 'HCP_Masters.xlsx',
    });
  });

  test('exportHcpMastersReportToExcel throws when rows is not an array', async () => {
    const { exportHcpMastersReportToExcel } = await import(UTIL_PATH);
    await expect(exportHcpMastersReportToExcel('bad')).rejects.toThrow(
      'Invalid data supplied for HCP Masters Excel export'
    );
  });

  test('exportHcpMastersReportToExcel uses default empty rows when omitted', async () => {
    jest.resetModules();
    const exportSingleSheetReportToExcelMock = jest.fn().mockResolvedValue({
      filePath: '/exports/HCP_Masters.xlsx',
      fileName: 'HCP_Masters.xlsx',
    });

    jest.unstable_mockModule('../../../src/utils/singleSheetExcelExport.util.js', () => ({
      exportSingleSheetReportToExcel: exportSingleSheetReportToExcelMock,
    }));

    const { exportHcpMastersReportToExcel } = await import(UTIL_PATH);
    await exportHcpMastersReportToExcel();

    expect(exportSingleSheetReportToExcelMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [],
      })
    );
  });

  test('throws when rows is not an array', async () => {
    const { exportHcpMastersReportToExcelFourSheets } = await import(UTIL_PATH);
    await expect(exportHcpMastersReportToExcelFourSheets(null)).rejects.toThrow(
      'Invalid data supplied for HCP Masters Excel export'
    );
  });

  test('builds 4 sheets and summary sheets have title rows, frozen header at row 3, total row, blank row, then data', async () => {
    jest.resetModules();

    // --- Mocks ---
    const mkdirSyncMock = jest.fn();
    const dirnameMock = jest.fn((p) => p);
    const joinMock = jest.fn((...parts) => parts.join('/'));

    const generateAstraReportFileNameMock = jest
      .fn()
      .mockReturnValue('HCP_Masters_TEST.xlsx');

    // Minimal fake ExcelJS streaming workbook/worksheet/row
    class FakeRow {
      constructor(valuesOrObj) {
        this._valuesOrObj = valuesOrObj;
        this._cells = [null, {}, {}]; // 1-based-ish
      }
      eachCell(cb) {
        // Pretend 2 columns exist
        for (let i = 1; i <= 2; i++) cb(this._cells[i], i);
      }
      get values() {
        return this._valuesOrObj;
      }
      commit() {}
    }

    class FakeWorksheet {
      constructor(name, opts) {
        this.name = name;
        this.opts = opts;
        this.rows = [];
        this.merges = [];
        this._columns = [];
      }
      set columns(cols) {
        this._columns = cols;
      }
      get columns() {
        return this._columns;
      }
      addRow(valuesOrObj) {
        const r = new FakeRow(valuesOrObj);
        this.rows.push(valuesOrObj);
        return r;
      }
      getRow(n) {
        // In streaming mode, row 1 exists after setting columns; good enough for header styling call
        return new FakeRow([]);
      }
      mergeCells(r1, c1, r2, c2) {
        this.merges.push([r1, c1, r2, c2]);
      }
      commit() {}
    }

    class FakeWorkbookWriter {
      constructor({ filename }) {
        this.filename = filename;
        this.sheets = [];
        FakeWorkbookWriter.lastInstance = this;
      }
      addWorksheet(name, opts) {
        const ws = new FakeWorksheet(name, opts);
        this.sheets.push(ws);
        return ws;
      }
      async commit() {}
    }
    FakeWorkbookWriter.lastInstance = null;

    const ExcelJSMock = {
      stream: { xlsx: { WorkbookWriter: FakeWorkbookWriter } },
    };

    jest.unstable_mockModule('exceljs', () => ({ default: ExcelJSMock }));
    jest.unstable_mockModule('fs', () => ({ default: { mkdirSync: mkdirSyncMock } }));
    jest.unstable_mockModule('path', () => ({ default: { join: joinMock, dirname: dirnameMock } }));
    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      generateAstraReportFileName: generateAstraReportFileNameMock,
    }));

    const { exportHcpMastersReportToExcelFourSheets } = await import(UTIL_PATH);

    const rows = [
      {
        segment_name: 'S1',
        brand_segmentation: 'B2, B1',
        activitytagging: 'A1,A1, A2',
        doctor_name: 'Dr 1',
      },
      {
        segment_name: 'S1',
        brand_segmentation: '',
        activitytagging: null,
        doctor_name: 'Dr 2',
      },
      {
        segment_name: 'S2',
        brand_segmentation: 'B1',
        activitytagging: 'A2',
        doctor_name: 'Dr 3',
      },
      // Cover shapeRow "safe" branch (non-object) and normalizeGroupKey empty/whitespace
      null,
      { segment_name: '   ', brand_segmentation: undefined, activitytagging: undefined },
    ];

    const result = await exportHcpMastersReportToExcelFourSheets(rows);

    expect(result).toEqual({
      filePath: expect.stringContaining('/exports/'),
      fileName: 'HCP_Masters_TEST.xlsx',
    });
    expect(mkdirSyncMock).toHaveBeenCalled();
    expect(generateAstraReportFileNameMock).toHaveBeenCalledWith('HCP_Masters', undefined, '.xlsx');

    const wb = FakeWorkbookWriter.lastInstance;
    expect(wb).toBeTruthy();
    expect(wb.sheets.map((s) => s.name)).toEqual([
      'TM Doctors List',
      'Segment Summary',
      'Brand Segmentation Summary',
      'Activity Summary',
    ]);

    const segmentSheet = wb.sheets[1];
    expect(segmentSheet.opts.views[0]).toMatchObject({ state: 'frozen', ySplit: 3, activeCell: 'A4' });
    // Row layout for summary sheets:
    // 1) title row, 2) empty row, 3) header row (array), 4) total row (object), 5) empty row (object), then data rows (objects)
    expect(segmentSheet.rows[0]).toEqual(['Segment Summary']);
    expect(segmentSheet.rows[1]).toEqual([]);
    expect(Array.isArray(segmentSheet.rows[2])).toBe(true);
    // segment groups: S1(2), S2(1), ''(2 from null+whitespace row)
    expect(segmentSheet.rows[3]).toMatchObject({ doctor_segment: 'Total', total_doctors: 5 });
    expect(segmentSheet.rows[4]).toMatchObject({});
    // Data rows should exist after spacer
    expect(segmentSheet.rows.slice(5)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ doctor_segment: 'S1', total_doctors: 2 }),
        expect.objectContaining({ doctor_segment: 'S2', total_doctors: 1 }),
        expect.objectContaining({ doctor_segment: '', total_doctors: 2 }),
      ])
    );

    const brandSheet = wb.sheets[2];
    expect(brandSheet.opts.views[0]).toMatchObject({ state: 'frozen', ySplit: 3, activeCell: 'A4' });
    expect(brandSheet.rows[0]).toEqual(['Brand Segmentation Summary']);
    expect(brandSheet.rows[1]).toEqual([]);
    expect(Array.isArray(brandSheet.rows[2])).toBe(true);
    // brand split:
    // - row1: B2,B1 => B1 +1, B2 +1
    // - row2: '' => '' +1
    // - row3: B1 => B1 +1
    // - row4: null row => '' +1
    // - row5: undefined => '' +1
    // Total is sum across groups: B1(2)+B2(1)+''(3) = 6
    expect(brandSheet.rows[3]).toMatchObject({ brand_segmentation: 'Total', total_doctors: 6 });

    const activitySheet = wb.sheets[3];
    expect(activitySheet.opts.views[0]).toMatchObject({ state: 'frozen', ySplit: 3, activeCell: 'A4' });
    expect(activitySheet.rows[0]).toEqual(['Activity Summary']);
    expect(activitySheet.rows[1]).toEqual([]);
    expect(Array.isArray(activitySheet.rows[2])).toBe(true);
    // activity split:
    // - row1 A1,A1,A2 => A1 +1, A2 +1
    // - row2 null => '' +1
    // - row3 A2 => A2 +1
    // - row4 null row => '' +1
    // - row5 undefined => '' +1
    // Total is sum across groups: A1(1)+A2(2)+''(3) = 6
    expect(activitySheet.rows[3]).toMatchObject({ activity_tagging: 'Total', total_doctors: 6 });
  });

  test('supports omitted rows for four-sheet export', async () => {
    jest.resetModules();

    class FakeRow {
      eachCell() {}
      commit() {}
    }

    class FakeWorksheet {
      constructor() {
        this.rows = [];
      }
      set columns(value) {
        this._columns = value;
      }
      getRow() {
        return new FakeRow();
      }
      addRow(value) {
        this.rows.push(value);
        return new FakeRow();
      }
      mergeCells() {}
      commit() {}
    }

    class FakeWorkbookWriter {
      constructor() {
        this.sheets = [];
      }
      addWorksheet() {
        const ws = new FakeWorksheet();
        this.sheets.push(ws);
        return ws;
      }
      async commit() {}
    }

    jest.unstable_mockModule('exceljs', () => ({
      default: { stream: { xlsx: { WorkbookWriter: FakeWorkbookWriter } } },
    }));
    jest.unstable_mockModule('fs', () => ({ default: { mkdirSync: jest.fn() } }));
    jest.unstable_mockModule('path', () => ({
      default: { join: (...parts) => parts.join('/'), dirname: (p) => p },
    }));
    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      generateAstraReportFileName: jest.fn().mockReturnValue('HCP_Masters_EMPTY.xlsx'),
    }));

    const { exportHcpMastersReportToExcelFourSheets } = await import(UTIL_PATH);
    const result = await exportHcpMastersReportToExcelFourSheets();

    expect(result.fileName).toBe('HCP_Masters_EMPTY.xlsx');
  });
});

