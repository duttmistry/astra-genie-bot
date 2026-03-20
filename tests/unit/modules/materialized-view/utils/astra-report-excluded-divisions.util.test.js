import { jest } from '@jest/globals';

const UTIL_PATH =
  '../../../../../src/modules/materialized-view/utils/astra-report-excluded-divisions.util.js';

describe('astra-report-excluded-divisions.util', () => {
  let getSiteSettingsMock;
  let loggerMock;

  const importUtil = async () => {
    jest.resetModules();
    getSiteSettingsMock = jest.fn();
    loggerMock = { warn: jest.fn() };

    jest.unstable_mockModule(
      '../../../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));

    return import(UTIL_PATH);
  };

  describe('getExcludedDivisionCodes', () => {
    test('returns default when site setting has default value', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({
        astra_report_excluded_division_codes: '7786,77,86',
      });
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['7786', '77', '86']);
    });

    test('returns custom codes from site setting', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({
        astra_report_excluded_division_codes: '99,100,101',
      });
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['99', '100', '101']);
    });

    test('returns default when getSiteSettings throws', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockRejectedValue(new Error('DB error'));
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['7786', '77', '86']);
      expect(loggerMock.warn).toHaveBeenCalledWith(
        'Failed to load astra_report_excluded_division_codes, using default',
        expect.objectContaining({ error: 'DB error' })
      );
    });

    test('returns default when setting value is empty string', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({
        astra_report_excluded_division_codes: '',
      });
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['7786', '77', '86']);
    });

    test('trims and filters empty parts', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({
        astra_report_excluded_division_codes: ' 99 , 100 , ',
      });
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['99', '100']);
    });

    test('returns default when setting key is missing', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({});
      const codes = await mod.getExcludedDivisionCodes();
      expect(codes).toEqual(['7786', '77', '86']);
    });
  });

  describe('constants', () => {
    test('ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY and DEFAULT_EXCLUDED_DIVISION_CODES are defined', async () => {
      const mod = await importUtil();
      getSiteSettingsMock.mockResolvedValue({});
      expect(mod.ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY).toBe(
        'astra_report_excluded_division_codes'
      );
      expect(mod.DEFAULT_EXCLUDED_DIVISION_CODES).toEqual(['7786', '77', '86']);
    });
  });
});
