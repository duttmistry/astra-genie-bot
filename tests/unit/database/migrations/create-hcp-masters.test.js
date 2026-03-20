import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'src/database/migrations/20260316090000-create-hcp-masters-s3.js'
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

describe('20260316090000-create-hcp-masters-s3 migration', () => {
  const schema = 'gg_india_sfe';
  const tableName = 'hcp_masters_s3';

  test('up creates table hcp_masters_s3 in gg_india_sfe schema', async () => {
    const createTableMock = jest.fn().mockResolvedValue(undefined);
    const sequelizeQueryMock = jest.fn().mockResolvedValue(undefined);
    const queryInterface = {
      createTable: createTableMock,
      sequelize: { query: sequelizeQueryMock },
    };
    const Sequelize = {
      STRING: (len) => `STRING(${len})`,
      TEXT: 'TEXT',
      BIGINT: 'BIGINT',
      INTEGER: 'INTEGER',
      DATE: 'DATE',
      literal: (v) => v,
    };

    const migration = loadCjsModule(MIGRATION_PATH);
    await migration.up(queryInterface, Sequelize);

    expect(createTableMock).toHaveBeenCalledTimes(1);
    const [tableRef, columns] = createTableMock.mock.calls[0];
    expect(tableRef).toEqual({ schema, tableName });

    expect(columns).toMatchObject({
      emp_division: expect.objectContaining({ allowNull: true }),
      employee_cd: expect.objectContaining({ allowNull: true }),
      doctor_name: expect.objectContaining({ allowNull: true }),
      row_fp: { type: 'BIGINT', allowNull: true },
      created_at: expect.objectContaining({
        allowNull: false,
        defaultValue: 'CURRENT_TIMESTAMP',
      }),
      updated_at: expect.objectContaining({
        allowNull: false,
        defaultValue: 'CURRENT_TIMESTAMP',
      }),
    });
    expect(Object.keys(columns)).toEqual(
      expect.arrayContaining([
        'emp_division',
        'employee_name',
        'emp_position_cd',
        'cegedim_customer_id',
        'drl_customer_oce_id',
        'doctor_name',
        'speciality_desc',
        'email',
        'phone_number',
        'city',
        'state',
        'created_at',
        'updated_at',
      ])
    );

    expect(sequelizeQueryMock).toHaveBeenCalledTimes(1);
    expect(sequelizeQueryMock.mock.calls[0][0]).toContain('idx_unique_hcp_masters_s3_row_fp');
    expect(sequelizeQueryMock.mock.calls[0][0]).toContain('hcp_masters_s3');
    expect(sequelizeQueryMock.mock.calls[0][1]).toEqual({ transaction: null });
  });

  test('down drops table hcp_masters_s3 from gg_india_sfe schema', async () => {
    const dropTableMock = jest.fn().mockResolvedValue(undefined);
    const sequelizeQueryMock = jest.fn().mockResolvedValue(undefined);
    const queryInterface = { dropTable: dropTableMock, sequelize: { query: sequelizeQueryMock } };

    const migration = loadCjsModule(MIGRATION_PATH);
    await migration.down(queryInterface);

    expect(sequelizeQueryMock).toHaveBeenCalledTimes(1);
    expect(sequelizeQueryMock.mock.calls[0][0]).toContain('DROP INDEX CONCURRENTLY IF EXISTS');
    expect(sequelizeQueryMock.mock.calls[0][0]).toContain('idx_unique_hcp_masters_s3_row_fp');
    expect(sequelizeQueryMock.mock.calls[0][1]).toEqual({ transaction: null });

    expect(dropTableMock).toHaveBeenCalledTimes(1);
    expect(dropTableMock).toHaveBeenCalledWith({ schema, tableName });
  });
});
