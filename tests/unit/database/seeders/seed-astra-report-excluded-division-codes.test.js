import { jest } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const SEEDER_PATH = path.resolve(
  process.cwd(),
  'src/database/seeders/20260219000000-seed-astra-report-excluded-division-codes.js'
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

describe('20260219000000-seed-astra-report-excluded-division-codes seeder', () => {
  test('up bulk inserts astra_report_excluded_division_codes site setting', async () => {
    const bulkInsert = jest.fn().mockResolvedValue(undefined);
    const queryInterface = { bulkInsert };
    const Sequelize = {
      fn: jest.fn((name) => name),
      Op: { in: 'IN' },
    };

    const seeder = loadCjsModule(SEEDER_PATH);
    await expect(seeder.up(queryInterface, Sequelize)).resolves.toBeUndefined();

    expect(bulkInsert).toHaveBeenCalledTimes(1);
    const [table, rows, options] = bulkInsert.mock.calls[0];

    expect(table).toEqual({ tableName: 'site_settings', schema: 'gg_india_sfe' });
    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('astra_report_excluded_division_codes');
    expect(rows[0].value).toBe('7786,77,86');
    expect(rows[0].information).toContain('Comma-separated');
    expect(rows[0].section).toBe('Astra Report');
    expect(options).toEqual({ ignoreDuplicates: true });
  });

  test('down bulk deletes astra_report_excluded_division_codes', async () => {
    const bulkDelete = jest.fn().mockResolvedValue(undefined);
    const queryInterface = { bulkDelete };
    const Sequelize = { Op: { in: 'IN' } };

    const seeder = loadCjsModule(SEEDER_PATH);
    await expect(seeder.down(queryInterface, Sequelize)).resolves.toBeUndefined();

    expect(bulkDelete).toHaveBeenCalledTimes(1);
    const [table, where] = bulkDelete.mock.calls[0];

    expect(table).toEqual({ tableName: 'site_settings', schema: 'gg_india_sfe' });
    expect(where).toEqual({ key: 'astra_report_excluded_division_codes' });
  });
});
