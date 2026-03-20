import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const SEEDER_PATH = path.resolve(
  process.cwd(),
  'src/database/seeders/20260122000002-seed-slow-report-expiry-settings.js'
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

describe('20260122000002-seed-slow-report-expiry-settings seeder', () => {
  test('up bulk inserts slow report expiry settings', async () => {
    const bulkInsert = jest.fn().mockResolvedValue(undefined);
    const queryInterface = { bulkInsert };
    const Sequelize = {
      fn: jest.fn((name) => name),
      Op: { in: 'IN' },
    };

    const seeder = loadCjsModule(SEEDER_PATH);
    const { up } = seeder;

    await expect(up(queryInterface, Sequelize)).resolves.toBeUndefined();

    expect(bulkInsert).toHaveBeenCalledTimes(1);
    const [table, rows] = bulkInsert.mock.calls[0];

    expect(table).toEqual({ tableName: 'site_settings', schema: 'gg_india_sfe' });
    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.key)).toEqual([
      'slow_report_expiry_minutes',
      'slow_report_expiry_cron_enabled',
      'slow_report_expiry_cron_frequency_minutes',
    ]);
  });

  test('down bulk deletes slow report expiry settings', async () => {
    const bulkDelete = jest.fn().mockResolvedValue(undefined);
    const queryInterface = { bulkDelete };
    const Sequelize = {
      Op: { in: 'IN' },
    };

    const seeder = loadCjsModule(SEEDER_PATH);
    const { down } = seeder;

    await expect(down(queryInterface, Sequelize)).resolves.toBeUndefined();

    expect(bulkDelete).toHaveBeenCalledTimes(1);
    const [table, where] = bulkDelete.mock.calls[0];

    expect(table).toEqual({ tableName: 'site_settings', schema: 'gg_india_sfe' });
    expect(where).toHaveProperty('key');
  });
});


