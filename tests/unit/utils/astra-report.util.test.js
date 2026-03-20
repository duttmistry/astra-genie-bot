import { jest } from '@jest/globals';

const UTIL_PATH = '../../../src/utils/astra-report.util.js';

describe('astra-report.util', () => {
  let nanoidMock;
  let dayjsMock;
  let opBetweenSymbol;
  let whereMock;
  let fnMock;
  let colMock;

  const importUtil = async () => {
    jest.resetModules();

    nanoidMock = jest.fn().mockReturnValue('ABCDE');
    dayjsMock = jest.fn(() => ({
      format: jest.fn(() => '31_01_2026_23_59_59_0530'),
    }));

    jest.unstable_mockModule('nanoid', () => ({
      nanoid: nanoidMock,
    }));

    jest.unstable_mockModule('dayjs', () => ({
      default: dayjsMock,
    }));

    opBetweenSymbol = Symbol('between');
    whereMock = jest.fn();
    fnMock = jest.fn((fnName, arg) => ({ fnName, arg }));
    colMock = jest.fn((column) => ({ column }));

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        sequelize: {
          where: whereMock,
          fn: fnMock,
          col: colMock,
        },
      },
    }));

    jest.unstable_mockModule('sequelize', () => ({
      Op: { between: opBetweenSymbol },
    }));

    const mod = await import(UTIL_PATH);
    return mod;
  };

  test('resolveMVName returns qualified MV name for valid role and throws for invalid role', async () => {
    const { resolveMVName } = await importUtil();

    expect(resolveMVName('psr')).toBe('gg_india_sfe.mv_tm_astra_report');
    expect(resolveMVName('ASM')).toBe('gg_india_sfe.mv_asm_astra_report');

    expect(() => resolveMVName('UNKNOWN')).toThrow('Invalid role provided: UNKNOWN');
  });

  test('BUILD_TIME_KEY_MONTH_FILTER builds between clause for known keys and empty object for default', async () => {
    const { BUILD_TIME_KEY_MONTH_FILTER } = await importUtil();

    const current = BUILD_TIME_KEY_MONTH_FILTER('current_month');
    expect(current.time_key[opBetweenSymbol]).toHaveLength(2);

    const last = BUILD_TIME_KEY_MONTH_FILTER('last_month');
    expect(last.time_key[opBetweenSymbol]).toHaveLength(2);

    const all = BUILD_TIME_KEY_MONTH_FILTER('All');
    expect(all).toEqual({});
  });

  test('normalizeEmail trims and lowercases email', async () => {
    const { normalizeEmail } = await importUtil();
    expect(normalizeEmail('  Foo.Bar@Example.COM ')).toBe('foo.bar@example.com');
  });

  test('distinctValues returns unique truthy values by key', async () => {
    const { distinctValues } = await importUtil();
    const rows = [{ role: 'PSR' }, { role: 'ASM' }, { role: 'PSR' }, { role: null }];
    expect(distinctValues(rows, 'role')).toEqual(['PSR', 'ASM']);
  });

  test('emailWhere builds sequelize where with LOWER(TRIM(col))', async () => {
    const { emailWhere } = await importUtil();

    emailWhere('email_column', 'foo@example.com');
    expect(whereMock).toHaveBeenCalled();
  });

  test('formatDateDDMMMYY formats valid dates and returns null/unchanged for invalid', async () => {
    const { formatDateDDMMMYY } = await importUtil();

    expect(formatDateDDMMMYY(null)).toBeNull();
    const formatted = formatDateDDMMMYY('2026-01-31T00:00:00Z');
    expect(typeof formatted).toBe('string');
    expect(formatted.endsWith('-26')).toBe(true);

    const invalid = formatDateDDMMMYY('not-a-date');
    expect(invalid).toBe('not-a-date');
  });

  test('groupKpisByRole groups KPI rows by role', async () => {
    const { groupKpisByRole } = await importUtil();

    const rows = [
      { role: 'PSR', value: 1 },
      { role: 'ASM', value: 2 },
      { role: 'PSR', value: 3 },
      { value: 4 },
    ];

    const grouped = await groupKpisByRole(rows);
    expect(Object.keys(grouped)).toEqual(['PSR', 'ASM']);
    expect(grouped.PSR).toHaveLength(2);
  });

  test('generateAstraReportFileName creates deterministic filename with mocked dayjs and nanoid', async () => {
    const { generateAstraReportFileName } = await importUtil();

    const name = generateAstraReportFileName('Astra_Report');
    expect(name).toBe('Astra_Report_31_01_2026_23_59_59_0530_ABCDE.xlsx');
    expect(nanoidMock).toHaveBeenCalledWith(5);
  });

  describe('toSafeString', () => {
    test('returns null and undefined as-is', async () => {
      const { toSafeString } = await importUtil();
      expect(toSafeString(null)).toBe(null);
      expect(toSafeString(undefined)).toBe(undefined);
    });

    test('returns string values as-is', async () => {
      const { toSafeString } = await importUtil();
      expect(toSafeString('')).toBe('');
      expect(toSafeString('hello')).toBe('hello');
      expect(toSafeString('EV-001')).toBe('EV-001');
    });

    test('converts number to string', async () => {
      const { toSafeString } = await importUtil();
      expect(toSafeString(0)).toBe('0');
      expect(toSafeString(123)).toBe('123');
      expect(toSafeString(987654321)).toBe('987654321');
    });

    test('converts boolean to string', async () => {
      const { toSafeString } = await importUtil();
      expect(toSafeString(true)).toBe('true');
      expect(toSafeString(false)).toBe('false');
    });

    test('converts BigInt to string', async () => {
      const { toSafeString } = await importUtil();
      expect(toSafeString(BigInt(9007199254740991))).toBe('9007199254740991');
    });

    test('converts Date to string', async () => {
      const { toSafeString } = await importUtil();
      const d = new Date('2026-02-23T21:56:25.000Z');
      expect(toSafeString(d)).toBe(d.toString());
    });
  });
});

/**
 * Tests for astra-report.util.js
 */
import {
  ROLE_MV_MAP,
  ASTRA_REPORT_ROLES,
  resolveMVName,
  BUILD_TIME_KEY_MONTH_FILTER,
  VALID_MONTH_FILTER_KEYS,
  isMonthFilterActive,
  formatDateDDMMMYY,
  formatDateDDMMMYYSingleDigitDate,
  formatDateTimeYYYYMMDDHHmmss,
  formatDateOrDateTimeIndian,
  formatMonthFilterName,
  generateAstraReportFileName,
  groupKpisByRole,
  ROLE_WISE_ROW_EXCLUDE_KEYS,
  STATIC_ASTRA_REPORT_COLUMNS,
  normalizeEmail,
  distinctValues,
  distinctValuesByCompositeKey,
} from '../../../src/utils/astra-report.util.js';
import { Op } from 'sequelize';
import dayjs from 'dayjs';

describe('astra-report.util', () => {
  describe('ROLE_MV_MAP', () => {
    it('should have correct role mappings', () => {
      expect(ROLE_MV_MAP.PSR).toBe('mv_tm_astra_report');
      expect(ROLE_MV_MAP.ASM).toBe('mv_asm_astra_report');
      expect(ROLE_MV_MAP.RSM).toBe('mv_rsm_astra_report');
    });
  });

  describe('ASTRA_REPORT_ROLES', () => {
    it('should contain expected roles', () => {
      expect(ASTRA_REPORT_ROLES).toContain('PSR');
      expect(ASTRA_REPORT_ROLES).toContain('ASM');
      expect(ASTRA_REPORT_ROLES).toContain('RSM');
      expect(ASTRA_REPORT_ROLES).toHaveLength(3);
    });
  });

  describe('resolveMVName', () => {
    it('should resolve PSR role correctly', () => {
      const result = resolveMVName('PSR');
      expect(result).toBe('gg_india_sfe.mv_tm_astra_report');
    });

    it('should resolve ASM role correctly', () => {
      const result = resolveMVName('ASM');
      expect(result).toBe('gg_india_sfe.mv_asm_astra_report');
    });

    it('should resolve RSM role correctly', () => {
      const result = resolveMVName('RSM');
      expect(result).toBe('gg_india_sfe.mv_rsm_astra_report');
    });

    it('should handle lowercase role', () => {
      const result = resolveMVName('psr');
      expect(result).toBe('gg_india_sfe.mv_tm_astra_report');
    });

    it('should handle mixed case role', () => {
      const result = resolveMVName('AsM');
      expect(result).toBe('gg_india_sfe.mv_asm_astra_report');
    });

    it('should throw error for invalid role', () => {
      expect(() => resolveMVName('INVALID')).toThrow('Invalid role provided: INVALID');
    });

    it('should throw error for null role', () => {
      expect(() => resolveMVName(null)).toThrow();
    });

    it('should throw error for undefined role', () => {
      expect(() => resolveMVName(undefined)).toThrow();
    });
  });

  describe('BUILD_TIME_KEY_MONTH_FILTER', () => {
    it('should return empty object for "All" filter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('All');
      expect(result).toEqual({});
    });

    it('should return empty object for default/undefined filter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER();
      expect(result).toEqual({});
    });

    it('should return empty object for null filter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER(null);
      expect(result).toEqual({});
    });

    it('should build filter for current_month', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('current_month');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for last_month', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('last_month');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for 2_months_ago', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('2_months_ago');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for last_2_month', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('last_2_month');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for last_3_month', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('last_3_month');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for rolling_quarter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('rolling_quarter');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for 6_months_ago', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('6_months_ago');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for current_quarter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('current_quarter');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should build filter for last_quarter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('last_quarter');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
      expect(Array.isArray(result.time_key[Op.between])).toBe(true);
      expect(result.time_key[Op.between]).toHaveLength(2);
    });

    it('should handle case-insensitive filter', () => {
      const result = BUILD_TIME_KEY_MONTH_FILTER('CURRENT_MONTH');
      expect(result).toHaveProperty('time_key');
      expect(result.time_key).toHaveProperty([Op.between]);
    });

    it('should return empty object for unknown filter', () => {
      expect(BUILD_TIME_KEY_MONTH_FILTER('unknown_filter')).toEqual({});
      expect(BUILD_TIME_KEY_MONTH_FILTER('')).toEqual({});
    });
  });

  describe('formatDateDDMMMYY', () => {
    it('should format valid date correctly', () => {
      const date = new Date('2026-01-15');
      const result = formatDateDDMMMYY(date);
      expect(result).toMatch(/^\d{2}-[A-Za-z]{3}-\d{2}$/);
      expect(result).toBe('15-Jan-26');
    });

    it('should format ISO string correctly', () => {
      const result = formatDateDDMMMYY('2026-01-15T10:30:00Z');
      expect(result).toMatch(/^\d{2}-[A-Za-z]{3}-\d{2}$/);
    });

    it('should format timestamp correctly', () => {
      const timestamp = new Date('2026-12-31').getTime();
      const result = formatDateDDMMMYY(timestamp);
      expect(result).toMatch(/^\d{2}-[A-Za-z]{3}-\d{2}$/);
    });

    it('should return null for null input', () => {
      const result = formatDateDDMMMYY(null);
      expect(result).toBeNull();
    });

    it('should return null for undefined input', () => {
      const result = formatDateDDMMMYY(undefined);
      expect(result).toBeNull();
    });

    it('should return original value for invalid date', () => {
      const result = formatDateDDMMMYY('invalid-date');
      expect(result).toBe('invalid-date');
    });

    it('should handle leap year dates', () => {
      const date = new Date('2024-02-29');
      const result = formatDateDDMMMYY(date);
      expect(result).toBe('29-Feb-24');
    });

    it('should pad single digit days with zero', () => {
      const date = new Date('2026-01-05');
      const result = formatDateDDMMMYY(date);
      expect(result).toMatch(/^0\d-[A-Za-z]{3}-\d{2}$/);
    });
  });

  describe('formatDateDDMMMYYSingleDigitDate', () => {
    it('should format valid date without zero-padding single digit day', () => {
      const date = new Date(2026, 0, 5);
      const result = formatDateDDMMMYYSingleDigitDate(date);
      expect(result).toBe('5-Jan-26');
    });

    it('should return null for null or undefined input', () => {
      expect(formatDateDDMMMYYSingleDigitDate(null)).toBeNull();
      expect(formatDateDDMMMYYSingleDigitDate(undefined)).toBeNull();
    });

    it('should return original value for invalid date', () => {
      expect(formatDateDDMMMYYSingleDigitDate('invalid-date')).toBe('invalid-date');
    });
  });

  describe('generateAstraReportFileName', () => {
    it('should generate filename with default prefix', () => {
      const result = generateAstraReportFileName();
      expect(result).toMatch(/^Astra_Report_\d{2}_\d{2}_\d{4}_\d{2}_\d{2}_\d{2}_\d{4}_.+\.xlsx$/);
    });

    it('should generate filename with custom prefix', () => {
      const result = generateAstraReportFileName('Custom_Report');
      expect(result).toMatch(
        /^Custom_Report_\d{2}_\d{2}_\d{4}_\d{2}_\d{2}_\d{2}_\d{4}_[a-zA-Z0-9_-]{5}\.xlsx$/
      );
    });

    it('should generate filename with custom date', () => {
      const customDate = dayjs('2026-01-15T10:30:00');
      const result = generateAstraReportFileName('Test', customDate);
      expect(result).toContain('Test_');
      expect(result).toContain('15_01_2026');
      expect(result).toMatch(/\.xlsx$/);
    });

    it('should include unique nanoid in filename', () => {
      const result1 = generateAstraReportFileName();
      const result2 = generateAstraReportFileName();
      // Filenames should be different due to nanoid
      expect(result1).not.toBe(result2);
    });

    it('should end with .xlsx extension', () => {
      const result = generateAstraReportFileName();
      expect(result).toMatch(/\.xlsx$/);
    });
  });

  describe('groupKpisByRole', () => {
    it('should group KPIs by role', async () => {
      const kpiRows = [
        { role: 'PSR', data: 'data1' },
        { role: 'ASM', data: 'data2' },
        { role: 'PSR', data: 'data3' },
        { role: 'RSM', data: 'data4' },
      ];

      const result = await groupKpisByRole(kpiRows);
      expect(result).toHaveProperty('PSR');
      expect(result).toHaveProperty('ASM');
      expect(result).toHaveProperty('RSM');
      expect(result.PSR).toHaveLength(2);
      expect(result.ASM).toHaveLength(1);
      expect(result.RSM).toHaveLength(1);
    });

    it('should return empty object for empty array', async () => {
      const result = await groupKpisByRole([]);
      expect(result).toEqual({});
    });

    it('should skip rows without role', async () => {
      const kpiRows = [
        { role: 'PSR', data: 'data1' },
        { data: 'data2' }, // no role
        { role: 'ASM', data: 'data3' },
      ];

      const result = await groupKpisByRole(kpiRows);
      expect(result).toHaveProperty('PSR');
      expect(result).toHaveProperty('ASM');
      expect(result.PSR).toHaveLength(1);
      expect(result.ASM).toHaveLength(1);
    });

    it('should handle null/undefined rows', async () => {
      const result = await groupKpisByRole(null);
      expect(result ?? {}).toEqual({});
    });
  });

  describe('normalizeEmail', () => {
    it('should trim and lowercase email', () => {
      expect(normalizeEmail('  Test@Example.COM  ')).toBe('test@example.com');
    });

    it('should handle already normalized email', () => {
      expect(normalizeEmail('test@example.com')).toBe('test@example.com');
    });

    it('should handle email with spaces', () => {
      expect(normalizeEmail('  USER@DOMAIN.COM  ')).toBe('user@domain.com');
    });
  });

  describe('distinctValues', () => {
    it('should return distinct values for a key', () => {
      const rows = [
        { id: 1, name: 'A' },
        { id: 2, name: 'B' },
        { id: 3, name: 'A' },
        { id: 4, name: 'C' },
      ];
      const result = distinctValues(rows, 'name');
      expect(result).toEqual(['A', 'B', 'C']);
    });

    it('should filter out falsy values', () => {
      const rows = [
        { id: 1, name: 'A' },
        { id: 2, name: null },
        { id: 3, name: 'B' },
        { id: 4, name: '' },
        { id: 5, name: undefined },
      ];
      const result = distinctValues(rows, 'name');
      expect(result).toEqual(['A', 'B']);
    });

    it('should return empty array for empty rows', () => {
      const result = distinctValues([], 'name');
      expect(result).toEqual([]);
    });
  });

  describe('distinctValuesByCompositeKey', () => {
    it('returns unique id values deduplicated by (idKey, empCodeKey) pair', () => {
      const rows = [
        { emp_position_code: 'P1', employee_cd: 'E1' },
        { emp_position_code: 'P1', employee_cd: 'E1' },
        { emp_position_code: 'P2', employee_cd: 'E2' },
        { emp_position_code: 'P1', employee_cd: 'E2' },
      ];
      const result = distinctValuesByCompositeKey(
        rows,
        'emp_position_code',
        'employee_cd'
      );
      expect(result).toEqual(expect.arrayContaining(['P1', 'P2']));
      expect(result).toHaveLength(2);
    });

    it('filters out null or empty id', () => {
      const rows = [
        { asm_alignment_id: 1, asm_emp_code: 'A1' },
        { asm_alignment_id: null, asm_emp_code: 'A2' },
        { asm_alignment_id: '', asm_emp_code: 'A3' },
      ];
      const result = distinctValuesByCompositeKey(rows, 'asm_alignment_id', 'asm_emp_code');
      expect(result).toEqual([1]);
    });

    it('returns empty array for empty rows', () => {
      const result = distinctValuesByCompositeKey([], 'emp_position_code', 'employee_cd');
      expect(result).toEqual([]);
    });
  });

  describe('isMonthFilterActive', () => {
    it('returns false for null or undefined', () => {
      expect(isMonthFilterActive(null)).toBe(false);
      expect(isMonthFilterActive(undefined)).toBe(false);
    });

    it('returns false for non-string', () => {
      expect(isMonthFilterActive(123)).toBe(false);
    });

    it('returns false for empty string or "all"', () => {
      expect(isMonthFilterActive('')).toBe(false);
      expect(isMonthFilterActive('all')).toBe(false);
      expect(isMonthFilterActive('  all  ')).toBe(false);
    });

    it('returns true for current_month, last_month, etc.', () => {
      expect(isMonthFilterActive('current_month')).toBe(true);
      expect(isMonthFilterActive('last_month')).toBe(true);
      expect(isMonthFilterActive('  rolling_quarter  ')).toBe(true);
    });
  });

  describe('VALID_MONTH_FILTER_KEYS', () => {
    it('contains expected filter keys', () => {
      expect(VALID_MONTH_FILTER_KEYS).toContain('current_month');
      expect(VALID_MONTH_FILTER_KEYS).toContain('last_month');
      expect(VALID_MONTH_FILTER_KEYS).toContain('rolling_quarter');
      expect(VALID_MONTH_FILTER_KEYS).toContain('all');
    });
  });

  describe('formatDateTimeYYYYMMDDHHmmss', () => {
    it('formats valid date to YYYY-MM-DD HH:mm:ss in Asia/Kolkata', () => {
      const result = formatDateTimeYYYYMMDDHHmmss('2026-02-23T16:26:25.000Z');
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    });

    it('returns null for null or undefined', () => {
      expect(formatDateTimeYYYYMMDDHHmmss(null)).toBeNull();
      expect(formatDateTimeYYYYMMDDHHmmss(undefined)).toBeNull();
    });

    it('returns original value for invalid date', () => {
      expect(formatDateTimeYYYYMMDDHHmmss('not-a-date')).toBe('not-a-date');
    });
  });

  describe('formatMonthFilterName', () => {
    it('should format snake_case to Title Case', () => {
      expect(formatMonthFilterName('current_month')).toBe('Current Month');
      expect(formatMonthFilterName('last_2_month')).toBe('Last 2 Month');
    });

    it('should trim and lowercase before formatting', () => {
      expect(formatMonthFilterName('  ROLLING_QUARTER  ')).toBe('Rolling Quarter');
    });

    it('should collapse multiple underscores', () => {
      expect(formatMonthFilterName('last___month')).toBe('Last Month');
    });

    it('should return empty string for null or undefined', () => {
      expect(formatMonthFilterName(null)).toBe('');
      expect(formatMonthFilterName(undefined)).toBe('');
    });

    it('should return empty string for non-string', () => {
      expect(formatMonthFilterName(123)).toBe('');
    });
  });

  describe('formatDateOrDateTimeIndian', () => {
    it('should format date-only value as DD/MM/YYYY', () => {
      const result = formatDateOrDateTimeIndian('2026-01-15');
      expect(result).toBe('15/01/2026');
    });

    it('should format datetime with time as DD/MM/YYYY hh:mm:ss', () => {
      const result = formatDateOrDateTimeIndian('2026-01-15T14:30:00');
      expect(result).toMatch(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/);
    });

    it('should return null for null or undefined', () => {
      expect(formatDateOrDateTimeIndian(null)).toBeNull();
      expect(formatDateOrDateTimeIndian(undefined)).toBeNull();
    });

    it('should return original value for invalid date', () => {
      expect(formatDateOrDateTimeIndian('not-a-date')).toBe('not-a-date');
    });
  });

  describe('STATIC_ASTRA_REPORT_COLUMNS', () => {
    it('should be a non-empty array of column configs', () => {
      expect(Array.isArray(STATIC_ASTRA_REPORT_COLUMNS)).toBe(true);
      expect(STATIC_ASTRA_REPORT_COLUMNS.length).toBeGreaterThan(0);
    });

    it('should have key, header, and width on each static column', () => {
      const first = STATIC_ASTRA_REPORT_COLUMNS[0];
      expect(first).toHaveProperty('key');
      expect(first).toHaveProperty('header');
      expect(first).toHaveProperty('width');
    });

    it('should include rsm_name with correct header and width', () => {
      const col = STATIC_ASTRA_REPORT_COLUMNS.find((c) => c.key === 'rsm_name');
      expect(col).toBeDefined();
      expect(col.header).toBe('RSM Name');
      expect(col.width).toBe(22);
    });

    it('should include rsm_category with correct header and width', () => {
      const col = STATIC_ASTRA_REPORT_COLUMNS.find((c) => c.key === 'rsm_category');
      expect(col).toBeDefined();
      expect(col.header).toBe('RSM Category');
      expect(col.width).toBe(22);
    });

    it('should include sm_position_id with correct header and width', () => {
      const col = STATIC_ASTRA_REPORT_COLUMNS.find((c) => c.key === 'sm_position_id');
      expect(col).toBeDefined();
      expect(col.header).toBe('SM Position ID');
      expect(col.width).toBe(18);
    });
  });

  describe('ROLE_WISE_ROW_EXCLUDE_KEYS', () => {
    it('should have RSM exclude keys', () => {
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.RSM).toBeInstanceOf(Set);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.has('tm_position_id')).toBe(true);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.has('asm_position_id')).toBe(true);
    });

    it('RSM should exclude state', () => {
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.RSM.has('state')).toBe(true);
    });

    it('should have ASM exclude keys', () => {
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.ASM).toBeInstanceOf(Set);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.has('tm_position_id')).toBe(true);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.has('asm_position_id')).toBe(false);
    });

    it('ASM should exclude state and rsm_category', () => {
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.has('state')).toBe(true);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.ASM.has('rsm_category')).toBe(true);
    });

    it('PSR should exclude only rsm_category', () => {
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.PSR).toBeInstanceOf(Set);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.PSR.has('rsm_category')).toBe(true);
      expect(ROLE_WISE_ROW_EXCLUDE_KEYS.PSR.size).toBe(1);
    });
  });
});
