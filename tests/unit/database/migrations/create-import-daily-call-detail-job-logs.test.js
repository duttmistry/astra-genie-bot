import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'src/database/migrations/20260211000000-create-import-daily-call-detail-job-logs.js'
);

function loadCjsModule(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const localRequire = createRequire(filePath);

  const sandbox = {
    module: { exports: {} },
    exports: {},
    require: localRequire,
    __filename: filePath,
    __dirname: path.dirname(filePath),
  };

  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  return sandbox.module.exports;
}

describe('20260211000000-create-import-daily-call-detail-job-logs migration', () => {
  test('up creates table with correct schema and columns', async () => {
    const createTableMock = jest.fn().mockResolvedValue(undefined);
    const addIndexMock = jest.fn().mockResolvedValue(undefined);
    const queryInterface = {
      createTable: createTableMock,
      addIndex: addIndexMock,
    };
    const Sequelize = {
      UUID: 'UUID',
      DATE: 'DATE',
      STRING: jest.fn((n) => `STRING(${n})`),
      INTEGER: 'INTEGER',
      BOOLEAN: 'BOOLEAN',
      TEXT: 'TEXT',
      fn: jest.fn(() => 'NOW'),
      literal: jest.fn((s) => s),
    };

    const migration = loadCjsModule(MIGRATION_PATH);
    await migration.up(queryInterface, Sequelize);

    expect(createTableMock).toHaveBeenCalledTimes(1);
    const [tableRef, columns] = createTableMock.mock.calls[0];
    expect(tableRef).toEqual({
      schema: 'gg_india_sfe',
      tableName: 'import_daily_call_detail_job_logs',
    });
    expect(columns).toMatchObject({
      id: expect.objectContaining({ type: 'UUID', primaryKey: true }),
      started_at: expect.objectContaining({ type: 'DATE', allowNull: false }),
      ended_at: expect.objectContaining({ type: 'DATE', allowNull: true }),
      status: expect.objectContaining({ type: expect.any(String), defaultValue: 'running' }),
      total_records_inserted: expect.objectContaining({ type: 'INTEGER', defaultValue: 0 }),
      files_processed: expect.objectContaining({ type: 'INTEGER', defaultValue: 0 }),
      total_files: expect.objectContaining({ type: 'INTEGER', allowNull: true }),
      batch_size: expect.objectContaining({ type: 'INTEGER', allowNull: false }),
      truncate_before_load: expect.objectContaining({ type: 'BOOLEAN', defaultValue: false }),
      sync_to_daily_call_report_gbq_sync: expect.objectContaining({
        type: 'BOOLEAN',
        defaultValue: true,
      }),
      request_id: expect.objectContaining({ type: expect.any(String), allowNull: true }),
      error_message: expect.objectContaining({ type: 'TEXT', allowNull: true }),
      created_at: expect.any(Object),
      updated_at: expect.any(Object),
    });
  });

  test('up adds indexes for started_at and status', async () => {
    const addIndexMock = jest.fn().mockResolvedValue(undefined);
    const queryInterface = {
      createTable: jest.fn().mockResolvedValue(undefined),
      addIndex: addIndexMock,
    };
    const Sequelize = {
      UUID: 'UUID',
      DATE: 'DATE',
      STRING: jest.fn((n) => `STRING(${n})`),
      INTEGER: 'INTEGER',
      BOOLEAN: 'BOOLEAN',
      TEXT: 'TEXT',
      fn: jest.fn(() => 'NOW'),
      literal: jest.fn((s) => s),
    };

    const migration = loadCjsModule(MIGRATION_PATH);
    await migration.up(queryInterface, Sequelize);

    expect(addIndexMock).toHaveBeenCalledTimes(2);
    const calls = addIndexMock.mock.calls;
    const tableRef = { schema: 'gg_india_sfe', tableName: 'import_daily_call_detail_job_logs' };
    expect(calls[0]).toEqual([
      tableRef,
      ['started_at'],
      { name: 'idx_import_daily_call_job_logs_started_at' },
    ]);
    expect(calls[1]).toEqual([
      tableRef,
      ['status'],
      { name: 'idx_import_daily_call_job_logs_status' },
    ]);
  });

  test('down drops the table', async () => {
    const dropTableMock = jest.fn().mockResolvedValue(undefined);
    const queryInterface = {
      dropTable: dropTableMock,
    };

    const migration = loadCjsModule(MIGRATION_PATH);
    await migration.down(queryInterface);

    expect(dropTableMock).toHaveBeenCalledTimes(1);
    expect(dropTableMock).toHaveBeenCalledWith({
      schema: 'gg_india_sfe',
      tableName: 'import_daily_call_detail_job_logs',
    });
  });
});
