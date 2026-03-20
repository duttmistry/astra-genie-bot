import { jest } from '@jest/globals';

const MODEL_PATH = '../../../src/models/HcpMastersS3.js';

describe('HcpMastersS3 model', () => {
  let capturedInit;
  let sequelizeMock;
  let DataTypesMock;
  let removeAttributeMock;

  beforeEach(() => {
    jest.resetModules();
    capturedInit = null;
    removeAttributeMock = jest.fn();
    DataTypesMock = {
      STRING: jest.fn((n) => `STRING(${n})`),
      BIGINT: 'BIGINT',
      INTEGER: 'INTEGER',
      DATE: 'DATE',
      TEXT: 'TEXT',
      NOW: 'NOW',
    };
    sequelizeMock = {};
    jest.unstable_mockModule('sequelize', () => {
      class MockModel {
        static init(attrs, options) {
          capturedInit = { attrs, options };
        }
        static removeAttribute = removeAttributeMock;
      }
      return { Model: MockModel };
    });
  });

  test('init is called with tableName hcp_masters_s3 and schema gg_india_sfe', async () => {
    const mod = await import(MODEL_PATH);
    mod.default(sequelizeMock, DataTypesMock);
    expect(capturedInit).not.toBeNull();
    expect(capturedInit.options).toMatchObject({
      tableName: 'hcp_masters_s3',
      schema: 'gg_india_sfe',
      hasPrimaryKeys: false,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
      underscored: false,
      paranoid: false,
    });
    expect(capturedInit.options.modelName).toBeUndefined();
  });

  test('init is called with expected HCP attributes', async () => {
    const mod = await import(MODEL_PATH);
    mod.default(sequelizeMock, DataTypesMock);
    expect(capturedInit.attrs).toMatchObject({
      emp_division: { type: expect.any(String), allowNull: true },
      employee_cd: { type: 'BIGINT', allowNull: true },
      employee_name: { type: expect.any(String), allowNull: true },
      doctor_name: { type: expect.any(String), allowNull: true },
      speciality_desc: { type: expect.any(String), allowNull: true },
      email: { type: expect.any(String), allowNull: true },
      city: { type: expect.any(String), allowNull: true },
      state: { type: expect.any(String), allowNull: true },
      full_address: { type: 'TEXT', allowNull: true },
      brand_segmentation: { type: 'TEXT', allowNull: true },
      activitytagging: { type: 'TEXT', allowNull: true },
      row_fp: { type: 'BIGINT', allowNull: true },
      created_at: { type: 'DATE', allowNull: false },
      updated_at: { type: 'DATE', allowNull: false },
    });
  });

  test('removeAttribute id is called after init', async () => {
    const mod = await import(MODEL_PATH);
    mod.default(sequelizeMock, DataTypesMock);
    expect(removeAttributeMock).toHaveBeenCalledWith('id');
  });
});
