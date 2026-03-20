import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

const REGISTRY_PATH = '../../../../../src/modules/reports/core/report-registry.js';

describe('report-registry', () => {
  let consoleLogSpy;

  beforeEach(() => {
    jest.resetModules();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy?.restore?.();
  });

  const mockHandler = () => ({
    fetchData: jest.fn().mockResolvedValue([]),
    exportToExcel: jest.fn().mockResolvedValue({ filePath: '/x', fileName: 'x.xlsx' }),
  });

  describe('registerReportHandler', () => {
    it('throws when reportKey is empty string', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() => registerReportHandler('', mockHandler())).toThrow(
        'Report key must be a non-empty string'
      );
    });

    it('throws when reportKey is null', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() => registerReportHandler(null, mockHandler())).toThrow(
        'Report key must be a non-empty string'
      );
    });

    it('throws when reportKey is not a string', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() => registerReportHandler(123, mockHandler())).toThrow(
        'Report key must be a non-empty string'
      );
    });

    it('throws when handler is null', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() => registerReportHandler('test_report', null)).toThrow(
        "Report handler for 'test_report' must have a fetchData function"
      );
    });

    it('throws when handler has no fetchData', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() =>
        registerReportHandler('test_report', { exportToExcel: jest.fn() })
      ).toThrow("Report handler for 'test_report' must have a fetchData function");
    });

    it('throws when handler has no exportToExcel', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      expect(() =>
        registerReportHandler('test_report', { fetchData: jest.fn() })
      ).toThrow("Report handler for 'test_report' must have an exportToExcel function");
    });

    it('registers handler and logs', async () => {
      const { registerReportHandler } = await import(REGISTRY_PATH);
      const handler = mockHandler();
      registerReportHandler('_test_key_', handler);
      expect(consoleLogSpy).toHaveBeenCalledWith('✅ Registered report handler: _test_key_');
    });
  });

  describe('getReportHandler', () => {
    it('returns null for unregistered key', async () => {
      const { getReportHandler } = await import(REGISTRY_PATH);
      expect(getReportHandler('nonexistent_key_xyz')).toBeNull();
    });

    it('returns handler for registered key', async () => {
      const { registerReportHandler, getReportHandler } = await import(REGISTRY_PATH);
      const handler = mockHandler();
      registerReportHandler('my_report', handler);
      expect(getReportHandler('my_report')).toBe(handler);
    });
  });

  describe('hasReportHandler', () => {
    it('returns false for unregistered key', async () => {
      const { hasReportHandler } = await import(REGISTRY_PATH);
      expect(hasReportHandler('unregistered')).toBe(false);
    });

    it('returns true after registration', async () => {
      const { registerReportHandler, hasReportHandler } = await import(REGISTRY_PATH);
      registerReportHandler('registered_report', mockHandler());
      expect(hasReportHandler('registered_report')).toBe(true);
    });
  });

  describe('getRegisteredReportKeys', () => {
    it('returns empty array when no handlers registered', async () => {
      const { getRegisteredReportKeys } = await import(REGISTRY_PATH);
      expect(getRegisteredReportKeys()).toEqual([]);
    });

    it('returns all registered keys', async () => {
      const { registerReportHandler, getRegisteredReportKeys } = await import(REGISTRY_PATH);
      registerReportHandler('key_a', mockHandler());
      registerReportHandler('key_b', mockHandler());
      const keys = getRegisteredReportKeys();
      expect(keys).toContain('key_a');
      expect(keys).toContain('key_b');
      expect(keys.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('getTotalRecordCount', () => {
    it('returns 0 for null reportData', async () => {
      const { getTotalRecordCount } = await import(REGISTRY_PATH);
      expect(getTotalRecordCount('astra_report', null)).toBe(0);
      expect(getTotalRecordCount('sample_and_promo', undefined)).toBe(0);
    });

    it('returns sum of rsmData, ASMData, TMData count for astra_report', async () => {
      const { getTotalRecordCount } = await import(REGISTRY_PATH);
      const data = {
        rsmData: { count: 10 },
        ASMData: { count: 20 },
        TMData: { count: 5 },
      };
      expect(getTotalRecordCount('astra_report', data)).toBe(35);
    });

    it('handles astra_report with missing or non-number counts', async () => {
      const { getTotalRecordCount } = await import(REGISTRY_PATH);
      expect(getTotalRecordCount('astra_report', { rsmData: {}, ASMData: {}, TMData: {} })).toBe(0);
      expect(
        getTotalRecordCount('astra_report', {
          rsmData: { count: '5' },
          ASMData: { count: null },
          TMData: {},
        })
      ).toBe(0);
    });

    it('returns array length for non-astra_report reportData', async () => {
      const { getTotalRecordCount } = await import(REGISTRY_PATH);
      expect(getTotalRecordCount('sample_and_promo', [1, 2, 3])).toBe(3);
      expect(getTotalRecordCount('daily_call_report', [])).toBe(0);
    });

    it('returns 0 for non-array non-astra object', async () => {
      const { getTotalRecordCount } = await import(REGISTRY_PATH);
      expect(getTotalRecordCount('other', { foo: 1 })).toBe(0);
    });
  });
});
