import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'src/database/migrations/20260122000002-add-expired-status-to-export-jobs.js'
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

describe('20260122000002-add-expired-status-to-export-jobs migration', () => {
  test('up executes ALTER TYPE enum change', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    const queryInterface = {
      sequelize: { query },
    };

    const migration = loadCjsModule(MIGRATION_PATH);
    const { up } = migration;

    await expect(up(queryInterface, {})).resolves.toBeUndefined();

    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0];
    expect(sql).toContain('ALTER TYPE');
    expect(sql).toContain('"gg_india_sfe"."enum_export_jobs_status"');
    expect(sql).toContain("ADD VALUE IF NOT EXISTS 'expired'");
  });

  test('down completes without throwing', async () => {
    const queryInterface = {};

    const migration = loadCjsModule(MIGRATION_PATH);
    const { down } = migration;

    await expect(down(queryInterface)).resolves.not.toThrow();
  });
});

