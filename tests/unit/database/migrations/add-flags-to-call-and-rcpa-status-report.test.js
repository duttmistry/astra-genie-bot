import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'src/database/migrations/20260128090002-add-flags-to-call-and-rcpa-status-report.js'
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

describe('20260128090002-add-flags-to-call-and-rcpa-status-report migration', () => {
  const makeQueryInterface = () => ({
    addColumn: jest.fn().mockResolvedValue(undefined),
    removeColumn: jest.fn().mockResolvedValue(undefined),
  });

  const FLAGS = [
    'SUPER_CORE_PLUS_FLAG',
    'SUPER_CORE_FLAG',
    'PV_ADDITION_FLAG',
    'PV_FREQUENCY_FLAG',
    'DIV_SUPER_CORE_STAR_FLAG',
    'DSC_REGAIN_FLAG',
    'SOG_FLAG',
    'SOG_HVI_FLAG',
    'READY_KARE_FLAG',
    'ASM_FOCUSED_FLAG',
    'RSM_FOCUSED_FLAG',
    'ASM_TOP_50_FLAG',
    'RSM_TOP_50_FLAG',
    'TM_TOP_30_FLAG',
    'CRM_DOC_FLAG',
    'ASM_TOP_N_FLAG',
    'AOP_FLAG',
  ];

  test('up adds all flag columns to call_and_rcpa_status_report table', async () => {
    const queryInterface = makeQueryInterface();
    const Sequelize = { STRING: (len) => `STRING(${len})` };

    const migration = loadCjsModule(MIGRATION_PATH);
    const { up } = migration;

    await expect(up(queryInterface, Sequelize)).resolves.toBeUndefined();

    // Each flag should result in one addColumn call with the expected table reference
    expect(queryInterface.addColumn).toHaveBeenCalledTimes(FLAGS.length);

    FLAGS.forEach((flagName, index) => {
      const call = queryInterface.addColumn.mock.calls[index];
      expect(call[0]).toEqual({
        tableName: 'call_and_rcpa_status_report',
        schema: 'gg_india_sfe',
      });
      expect(call[1]).toBe(flagName);
      expect(call[2]).toEqual(
        expect.objectContaining({
          allowNull: true,
        })
      );
    });
  });

  test('up swallows duplicate column errors (code 42701) for any flag', async () => {
    // Simulate first flag already existing and others being added normally
    const queryInterface = {
      addColumn: jest
        .fn()
        .mockRejectedValueOnce({
          original: { code: '42701' },
        })
        .mockResolvedValue(undefined),
    };
    const Sequelize = { STRING: (len) => `STRING(${len})` };

    const migration = loadCjsModule(MIGRATION_PATH);
    const { up } = migration;

    await expect(up(queryInterface, Sequelize)).resolves.toBeUndefined();

    // All flags still attempted; duplicate error does not break the loop
    expect(queryInterface.addColumn).toHaveBeenCalledTimes(FLAGS.length);
  });

  test('up rethrows non-duplicate errors from addColumn', async () => {
    const queryInterface = {
      addColumn: jest.fn().mockRejectedValueOnce(new Error('unexpected error')),
    };
    const Sequelize = { STRING: (len) => `STRING(${len})` };

    const migration = loadCjsModule(MIGRATION_PATH);
    const { up } = migration;

    await expect(up(queryInterface, Sequelize)).rejects.toThrow('unexpected error');
  });

  test('down removes all flag columns from call_and-rcpa_status_report table', async () => {
    const queryInterface = makeQueryInterface();

    const migration = loadCjsModule(MIGRATION_PATH);
    const { down } = migration;

    await expect(down(queryInterface, {})).resolves.toBeUndefined();

    expect(queryInterface.removeColumn).toHaveBeenCalledTimes(FLAGS.length);

    FLAGS.forEach((flagName, index) => {
      const call = queryInterface.removeColumn.mock.calls[index];
      expect(call[0]).toEqual({
        tableName: 'call_and_rcpa_status_report',
        schema: 'gg_india_sfe',
      });
      expect(call[1]).toBe(flagName);
    });
  });
});


