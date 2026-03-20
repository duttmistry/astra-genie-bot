import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../src/utils/singleSheetExcelExport.util.js';

describe('singleSheetExcelExport.util', () => {
  let WorkbookWriterMock;
  let workbookMock;
  let worksheetMock;
  let headerRowMock;
  let mkdirSyncMock;
  let generateFileNameMock;

  const importModule = async () => {
    jest.resetModules();

    mkdirSyncMock = jest.fn();
    generateFileNameMock = jest.fn().mockReturnValue('Test_Report.xlsx');

    headerRowMock = {
      eachCell: jest.fn((cb) => {
        // Simulate at least one header cell so styling callback runs
        const fakeCell = {};
        cb(fakeCell);
      }),
      commit: jest.fn(),
    };

    worksheetMock = {
      columns: [],
      getRow: jest.fn(() => headerRowMock),
      addRow: jest.fn(() => ({
        commit: jest.fn(),
      })),
    };

    workbookMock = {
      addWorksheet: jest.fn(() => worksheetMock),
      commit: jest.fn().mockResolvedValue(undefined),
    };

    WorkbookWriterMock = jest.fn(() => workbookMock);

    jest.unstable_mockModule('exceljs', () => ({
      __esModule: true,
      default: {
        stream: {
          xlsx: {
            WorkbookWriter: WorkbookWriterMock,
          },
        },
      },
    }));

    jest.unstable_mockModule('fs', () => ({
      __esModule: true,
      default: {
        mkdirSync: mkdirSyncMock,
      },
    }));

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      generateAstraReportFileName: generateFileNameMock,
    }));

    const mod = await import(MODULE_PATH);
    return mod;
  };

  test('throws with custom validation error message when rows is not an array', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    await expect(
      exportSingleSheetReportToExcel({
        rows: null,
        validationErrorMessage: 'Custom error message',
        fileNameSuffix: 'Any_Report',
        sheetName: 'Sheet',
        columns: [],
      })
    ).rejects.toThrow('Custom error message');
  });

  test('throws with default validation error message when none provided', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    await expect(
      exportSingleSheetReportToExcel({
        rows: null,
        fileNameSuffix: 'Any_Report',
        sheetName: 'Sheet',
        columns: [],
      })
    ).rejects.toThrow('Invalid data supplied for Excel export');
  });

  test('creates workbook, applies header styling, and writes rows using mapRow', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    const rows = [{ value: 1 }, { value: 2 }];
    const columns = [{ header: 'Col1', key: 'col1', width: 10 }];

    const result = await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Mapped_Report',
      sheetName: 'MappedSheet',
      columns,
      mapRow: (row) => ({ mapped: row.value }),
    });

    expect(generateFileNameMock).toHaveBeenCalledWith(
      'Mapped_Report',
      undefined,
      '.xlsx'
    );
    expect(mkdirSyncMock).toHaveBeenCalledWith(
      expect.stringContaining('exports'),
      { recursive: true }
    );

    expect(WorkbookWriterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: expect.stringContaining('exports'),
        useSharedStrings: false,
        useStyles: true,
      })
    );

    expect(workbookMock.addWorksheet).toHaveBeenCalledWith(
      'MappedSheet',
      expect.objectContaining({
        views: expect.any(Array),
      })
    );
    expect(worksheetMock.columns).toBe(columns);

    expect(headerRowMock.eachCell).toHaveBeenCalledTimes(1);
    expect(headerRowMock.commit).toHaveBeenCalledTimes(1);

    expect(worksheetMock.addRow).toHaveBeenCalledTimes(2);
    expect(worksheetMock.addRow).toHaveBeenNthCalledWith(1, { mapped: 1 });
    expect(worksheetMock.addRow).toHaveBeenNthCalledWith(2, { mapped: 2 });

    expect(workbookMock.commit).toHaveBeenCalledTimes(1);
    expect(result.fileName).toBe('Test_Report.xlsx');
    expect(result.filePath).toEqual(expect.stringContaining('exports\\Test_Report.xlsx'));
  });

  test('writes rows without mapRow when no mapper is provided', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    const rows = [{ a: 1 }, { b: 2 }];
    const columns = [{ header: 'A', key: 'a', width: 10 }];

    await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Raw_Report',
      sheetName: 'RawSheet',
      columns,
    });

    expect(worksheetMock.addRow).toHaveBeenCalledWith(rows[0]);
    expect(worksheetMock.addRow).toHaveBeenCalledWith(rows[1]);
  });

  test('default exportFormat is xlsx and does not use CSV path', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    generateFileNameMock.mockReturnValue('Default_Report.xlsx');

    await exportSingleSheetReportToExcel({
      rows: [{ x: 1 }],
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Default_Report',
      sheetName: 'Sheet',
      columns: [{ header: 'X', key: 'x', width: 10 }],
    });

    expect(generateFileNameMock).toHaveBeenCalledWith(
      'Default_Report',
      undefined,
      '.xlsx'
    );
    expect(WorkbookWriterMock).toHaveBeenCalled();
  });

  test('addWorksheet is called with freeze header view so row 1 stays visible when scrolling', async () => {
    const { exportSingleSheetReportToExcel } = await importModule();

    await exportSingleSheetReportToExcel({
      rows: [{ a: 1 }],
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Freeze_Report',
      sheetName: 'DataSheet',
      columns: [{ header: 'Col A', key: 'a', width: 10 }],
    });

    expect(workbookMock.addWorksheet).toHaveBeenCalledTimes(1);
    expect(workbookMock.addWorksheet).toHaveBeenCalledWith(
      'DataSheet',
      expect.objectContaining({
        views: [
          {
            state: 'frozen',
            ySplit: 1,
            activeCell: 'A2',
            showGridLines: true,
          },
        ],
      })
    );
  });
});

describe('singleSheetExcelExport.util (CSV export)', () => {
  let mkdirSyncMock;
  let generateFileNameMock;
  let createWriteStreamMock;
  let writeStreamMock;
  let writtenChunks;

  const importModuleCsv = async () => {
    jest.resetModules();
    writtenChunks = [];

    mkdirSyncMock = jest.fn();
    generateFileNameMock = jest.fn().mockReturnValue('Test_Report_123.csv');

    writeStreamMock = {
      write: jest.fn((chunk) => {
        writtenChunks.push(chunk);
      }),
      end: jest.fn(),
      on: jest.fn((event, cb) => {
        if (event === 'finish') {
          setImmediate(cb);
        }
      }),
    };

    createWriteStreamMock = jest.fn(() => writeStreamMock);

    jest.unstable_mockModule('exceljs', () => ({
      __esModule: true,
      default: { stream: { xlsx: { WorkbookWriter: jest.fn() } } },
    }));

    jest.unstable_mockModule('fs', () => ({
      __esModule: true,
      default: {
        mkdirSync: mkdirSyncMock,
        createWriteStream: createWriteStreamMock,
      },
    }));

    jest.unstable_mockModule('../../../src/utils/astra-report.util.js', () => ({
      generateAstraReportFileName: generateFileNameMock,
    }));

    const mod = await import(
      '../../../src/utils/singleSheetExcelExport.util.js'
    );
    return mod;
  };

  test('when exportFormat is csv, calls generateAstraReportFileName with .csv extension', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    await exportSingleSheetReportToExcel({
      rows: [{ a: 1 }],
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'CSV_Report',
      sheetName: 'Sheet',
      reportKey: 'daily_call_report',
      columns: [{ header: 'Col A', key: 'a', width: 10 }],
      exportFormat: 'csv',
    });

    expect(generateFileNameMock).toHaveBeenCalledWith(
      'CSV_Report',
      undefined,
      '.csv'
    );
  });

  test('when exportFormat is csv and csvName provided, uses csvName over reportKey', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    await exportSingleSheetReportToExcel({
      rows: [{ a: 1 }],
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'CSV_Report',
      sheetName: 'Sheet',
      reportKey: 'daily_call_report',
      csvName: 'custom_csv_name',
      columns: [{ header: 'Col A', key: 'a', width: 10 }],
      exportFormat: 'csv',
    });

    expect(generateFileNameMock).toHaveBeenCalledWith(
      'custom_csv_name',
      undefined,
      '.csv'
    );
  });

  test('when exportFormat is csv, writes CSV header and data rows via createWriteStream', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    const columns = [
      { header: 'Name', key: 'name', width: 10 },
      { header: 'Score', key: 'score', width: 8 },
    ];
    const rows = [
      { name: 'Alice', score: 100 },
      { name: 'Bob', score: 200 },
    ];

    const result = await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Scores',
      sheetName: 'Scores',
      columns,
      exportFormat: 'csv',
    });

    expect(createWriteStreamMock).toHaveBeenCalledTimes(1);
    expect(createWriteStreamMock).toHaveBeenCalledWith(
      expect.stringContaining('.csv'),
      { encoding: 'utf8' }
    );
    expect(writeStreamMock.write).toHaveBeenCalledTimes(3);
    expect(writtenChunks[0]).toBe('Name,Score\n');
    expect(writtenChunks[1]).toBe('Alice,100\n');
    expect(writtenChunks[2]).toBe('Bob,200\n');
    expect(writeStreamMock.end).toHaveBeenCalledTimes(1);
    expect(result.fileName).toBe('Test_Report_123.csv');
    expect(result.filePath).toContain('.csv');
  });

  test('when exportFormat is csv, uses mapRow to shape each row', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    const columns = [{ header: 'Mapped', key: 'mapped', width: 10 }];
    const rows = [{ raw: 'value' }];

    await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Mapped',
      sheetName: 'S',
      columns,
      exportFormat: 'csv',
      mapRow: (row) => ({ mapped: `mapped:${row.raw}` }),
    });

    expect(writtenChunks[0]).toBe('Mapped\n');
    expect(writtenChunks[1]).toBe('mapped:value\n');
  });

  test('when exportFormat is csv, null/undefined values become empty cells', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    const columns = [
      { header: 'A', key: 'a', width: 5 },
      { header: 'B', key: 'b', width: 5 },
    ];
    const rows = [{ a: null, b: 2 }, { a: 'x', b: undefined }];

    await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Nulls',
      sheetName: 'S',
      columns,
      exportFormat: 'csv',
    });

    expect(writtenChunks[0]).toBe('A,B\n');
    expect(writtenChunks[1]).toBe(',2\n');
    expect(writtenChunks[2]).toBe('x,\n');
  });

  test('when exportFormat is csv, values containing comma are quoted', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    const columns = [{ header: 'Title', key: 'title', width: 20 }];
    const rows = [{ title: 'Hello, World' }];

    await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Comma',
      sheetName: 'S',
      columns,
      exportFormat: 'csv',
    });

    expect(writtenChunks[0]).toBe('Title\n');
    expect(writtenChunks[1]).toBe('"Hello, World"\n');
  });

  test('when exportFormat is csv, double quotes in value are escaped as ""', async () => {
    const { exportSingleSheetReportToExcel } = await importModuleCsv();

    const columns = [{ header: 'Text', key: 'text', width: 20 }];
    const rows = [{ text: 'Say "Hi"' }];

    await exportSingleSheetReportToExcel({
      rows,
      validationErrorMessage: 'Should not happen',
      fileNameSuffix: 'Quotes',
      sheetName: 'S',
      columns,
      exportFormat: 'csv',
    });

    expect(writtenChunks[1]).toBe('"Say ""Hi"""\n');
  });
});

