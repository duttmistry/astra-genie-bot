import { jest } from '@jest/globals';

const MODEL_PATH = '../../../src/models/ImportDailyCallDetailJobLog.js';

describe('ImportDailyCallDetailJobLog model', () => {
  let capturedInit;
  let sequelizeMock;
  let DataTypesMock;

  beforeEach(() => {
    jest.resetModules();
    capturedInit = null;
    DataTypesMock = {
      UUID: 'UUID',
      UUIDV4: 'uuid-v4',
      DATE: 'DATE',
      NOW: 'NOW',
      STRING: jest.fn((n) => `STRING(${n})`),
      INTEGER: 'INTEGER',
      BOOLEAN: 'BOOLEAN',
      TEXT: 'TEXT',
    };
    sequelizeMock = {};
    jest.unstable_mockModule('sequelize', () => ({
      Model: class MockModel {
        static init(attrs, options) {
          capturedInit = { attrs, options };
        }
      },
    }));
  });

  test('init is called with correct table options', async () => {
    const mod = await import(MODEL_PATH);
    mod.default(sequelizeMock, DataTypesMock);
    expect(capturedInit).not.toBeNull();
    expect(capturedInit.options).toMatchObject({
      modelName: 'ImportDailyCallDetailJobLog',
      tableName: 'import_daily_call_detail_job_logs',
      schema: 'gg_india_sfe',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
    });
  });

  test('init is called with expected attributes', async () => {
    const mod = await import(MODEL_PATH);
    mod.default(sequelizeMock, DataTypesMock);
    expect(capturedInit.attrs).toMatchObject({
      id: { type: 'UUID', defaultValue: 'uuid-v4', primaryKey: true },
      started_at: { type: 'DATE', allowNull: false },
      ended_at: { type: 'DATE', allowNull: true },
      status: { type: expect.any(String), allowNull: false, defaultValue: 'running' },
      total_records_inserted: { type: 'INTEGER', allowNull: false, defaultValue: 0 },
      files_processed: { type: 'INTEGER', allowNull: false, defaultValue: 0 },
      total_files: { type: 'INTEGER', allowNull: true },
      batch_size: { type: 'INTEGER', allowNull: false },
      truncate_before_load: { type: 'BOOLEAN', allowNull: false, defaultValue: false },
      sync_to_daily_call_report_gbq_sync: { type: 'BOOLEAN', allowNull: false, defaultValue: true },
      request_id: { type: expect.any(String), allowNull: true },
      error_message: { type: 'TEXT', allowNull: true },
    });
  });

  test('factory returns a constructor with associate', async () => {
    const mod = await import(MODEL_PATH);
    const Model = mod.default(sequelizeMock, DataTypesMock);
    expect(Model).toBeDefined();
    expect(typeof Model.associate).toBe('function');
    expect(() => Model.associate()).not.toThrow();
  });
});
