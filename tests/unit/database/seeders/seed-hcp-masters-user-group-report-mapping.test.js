import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const SEEDER_PATH = path.resolve(
  process.cwd(),
  'src/database/seeders/20260317000001-seed-hcp-masters-user-group-report-mapping.js'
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

describe('20260317000001-seed-hcp-masters-user-group-report-mapping seeder', () => {
  test('up throws when required report_master keys are missing', async () => {
    const queryInterface = {
      sequelize: {
        query: jest.fn().mockResolvedValue([]), // no rows -> missing
      },
      bulkInsert: jest.fn(),
    };
    const Sequelize = {
      QueryTypes: { SELECT: 'SELECT' },
      literal: (v) => v,
      Op: { in: Symbol('in') },
    };

    const seeder = loadCjsModule(SEEDER_PATH);

    await expect(seeder.up(queryInterface, Sequelize)).rejects.toThrow(
      /Required report_master records not found/
    );
    expect(queryInterface.bulkInsert).not.toHaveBeenCalled();
  });

  test('up bulk inserts mappings when report_master key exists', async () => {
    const queryInterface = {
      sequelize: {
        query: jest.fn().mockResolvedValue([{ key: 'hcp_masters' }]),
      },
      bulkInsert: jest.fn().mockResolvedValue(undefined),
    };
    const Sequelize = {
      QueryTypes: { SELECT: 'SELECT' },
      literal: (v) => v,
      Op: { in: Symbol('in') },
    };

    const seeder = loadCjsModule(SEEDER_PATH);

    await expect(seeder.up(queryInterface, Sequelize)).resolves.toBeUndefined();
    expect(queryInterface.sequelize.query).toHaveBeenCalledTimes(1);
    expect(queryInterface.bulkInsert).toHaveBeenCalledTimes(1);

    const [tableRef, rows, options] = queryInterface.bulkInsert.mock.calls[0];
    expect(tableRef).toEqual({ tableName: 'user_group_report_mapping', schema: 'gg_india_sfe' });
    expect(options).toEqual({ ignoreDuplicates: true });
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.group_name)).toEqual(['ADMIN', 'RSM', 'SM', 'ASM', 'PSR']);
    expect(rows.every((r) => r.report_key === 'hcp_masters')).toBe(true);
    expect(rows.every((r) => r.is_active === true)).toBe(true);
  });

  test('down bulk deletes mappings for groups + report_key', async () => {
    const queryInterface = {
      bulkDelete: jest.fn().mockResolvedValue(undefined),
    };
    const Sequelize = {
      Op: { in: 'IN' },
    };

    const seeder = loadCjsModule(SEEDER_PATH);

    await expect(seeder.down(queryInterface, Sequelize)).resolves.toBeUndefined();
    expect(queryInterface.bulkDelete).toHaveBeenCalledTimes(1);
    const [tableRef, where] = queryInterface.bulkDelete.mock.calls[0];
    expect(tableRef).toEqual({ tableName: 'user_group_report_mapping', schema: 'gg_india_sfe' });
    expect(where).toEqual({
      report_key: 'hcp_masters',
      group_name: {
        [Sequelize.Op.in]: ['ADMIN', 'RSM', 'SM', 'ASM', 'PSR'],
      },
    });
  });
});

