import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'src/database/migrations/20260122000003-add-is-admin-to-cached-and-archived-requests.js'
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

describe('20260122000003-add-is-admin-to-cached-and-archived-requests migration', () => {
  const makeQueryInterface = () => ({
    addColumn: jest.fn().mockResolvedValue(undefined),
    addIndex: jest.fn().mockResolvedValue(undefined),
    removeColumn: jest.fn().mockResolvedValue(undefined),
    removeIndex: jest.fn().mockResolvedValue(undefined),
  });

  test('up adds is_admin columns and indexes', async () => {
    const queryInterface = makeQueryInterface();
    const Sequelize = { BOOLEAN: 'BOOLEAN', fn: jest.fn(), NOW: 'NOW' };

    const migration = loadCjsModule(MIGRATION_PATH);
    const { up } = migration;

    await expect(up(queryInterface, Sequelize)).resolves.toBeUndefined();

    // Two addColumn calls: cached_requests and archived_requests
    expect(queryInterface.addColumn).toHaveBeenCalledTimes(2);
    expect(queryInterface.addColumn).toHaveBeenCalledWith(
      { schema: 'gg_india_sfe', tableName: 'cached_requests' },
      'is_admin',
      expect.objectContaining({
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      })
    );
    expect(queryInterface.addColumn).toHaveBeenCalledWith(
      { schema: 'gg_india_sfe', tableName: 'archived_requests' },
      'is_admin',
      expect.objectContaining({
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      })
    );

    // Two addIndex calls for each table
    expect(queryInterface.addIndex).toHaveBeenCalledTimes(2);
    expect(queryInterface.addIndex).toHaveBeenCalledWith(
      { schema: 'gg_india_sfe', tableName: 'cached_requests' },
      ['report_key', 'is_admin'],
      expect.objectContaining({ name: 'idx_cached_requests_report_key_is_admin' })
    );
    expect(queryInterface.addIndex).toHaveBeenCalledWith(
      { schema: 'gg_india_sfe', tableName: 'archived_requests' },
      ['report_key', 'is_admin'],
      expect.objectContaining({ name: 'idx_archived_requests_report_key_is_admin' })
    );
  });

  test('down removes indexes and columns', async () => {
    const queryInterface = makeQueryInterface();

    const migration = loadCjsModule(MIGRATION_PATH);
    const { down } = migration;

    await expect(down(queryInterface)).resolves.toBeUndefined();

    expect(queryInterface.removeIndex).toHaveBeenCalledTimes(2);
    expect(queryInterface.removeColumn).toHaveBeenCalledTimes(2);
  });
});


