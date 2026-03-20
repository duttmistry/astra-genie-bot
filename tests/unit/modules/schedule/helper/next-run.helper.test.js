import { jest } from '@jest/globals';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MODULE_PATH =
  '../../../../../src/modules/schedule/helper/next-run.helper.js';
const CONFIG_MODULE_PATH = path.resolve(
  'src/utils/schedule-monthly-options.config.js'
);
const HELPER_MODULE_URL = pathToFileURL(
  path.resolve('src/modules/schedule/helper/next-run.helper.js')
).href;

describe('next-run.helper', () => {
  const RealDate = Date;

  const importHelper = async () => {
    jest.resetModules();
    return import(MODULE_PATH);
  };

  afterEach(() => {
    global.Date = RealDate;
    jest.resetModules();
    jest.unstable_unmockModule?.('dayjs');
    jest.unstable_unmockModule?.('dayjs/plugin/utc.js');
    jest.unstable_unmockModule?.('dayjs/plugin/timezone.js');
    jest.unstable_unmockModule?.(CONFIG_MODULE_PATH);
  });

  const freezeNow = (isoString) => {
    const fixed = new RealDate(isoString);
    global.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) return fixed;
        return new RealDate(...args);
      }
      static now() {
        return fixed.getTime();
      }
      static parse(value) {
        return RealDate.parse(value);
      }
      static UTC(...args) {
        return RealDate.UTC(...args);
      }
    };
  };

  test('computes next daily run today or tomorrow depending on current time', async () => {
    freezeNow('2025-03-10T01:00:00.000Z');
    let { computeNextRunAt } = await importHelper();
    let result = computeNextRunAt({
      frequency: 'DAILY',
      scheduleTime: '09:30',
      timezone: 'UTC',
    });
    expect(result.toISOString()).toBe('2025-03-10T09:30:00.000Z');

    freezeNow('2025-03-10T10:00:00.000Z');
    ({ computeNextRunAt } = await importHelper());
    result = computeNextRunAt({
      frequency: 'DAILY',
      scheduleTime: '09:30',
      timezone: 'UTC',
    });
    expect(result.toISOString()).toBe('2025-03-11T09:30:00.000Z');
  });

  test('computes earliest weekly run across multiple valid days and rejects invalid/empty input', async () => {
    freezeNow('2025-03-10T10:00:00.000Z'); // Monday
    const { computeNextRunAt } = await importHelper();

    const result = computeNextRunAt({
      frequency: 'WEEKLY',
      scheduleTime: '09:30',
      timezone: 'UTC',
      dayOfWeek: 'MONDAY,WEDNESDAY',
    });
    expect(result.toISOString()).toBe('2025-03-12T09:30:00.000Z');

    expect(
      computeNextRunAt({
        frequency: 'WEEKLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfWeek: '',
      })
    ).toBeNull();

    expect(
      computeNextRunAt({
        frequency: 'WEEKLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfWeek: 'INVALID',
      })
    ).toBeNull();
  });

  test('computes weekly run for a single valid day and handles sunday/current-day rollover', async () => {
    freezeNow('2025-03-10T10:00:00.000Z'); // Monday after 09:30 UTC
    let { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'WEEKLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfWeek: 'MONDAY',
      }).toISOString()
    ).toBe('2025-03-17T09:30:00.000Z');

    freezeNow('2025-03-10T08:00:00.000Z'); // Monday before schedule time
    ({ computeNextRunAt } = await importHelper());
    expect(
      computeNextRunAt({
        frequency: 'WEEKLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfWeek: 'SUNDAY',
      }).toISOString()
    ).toBe('2025-03-16T09:30:00.000Z');
  });

  test('computes monthly numeric and named option runs and handles invalid options', async () => {
    freezeNow('2025-03-10T10:00:00.000Z');
    const { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 15,
      }).toISOString()
    ).toBe('2025-03-15T09:30:00.000Z');

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'first_working_day,early_bird',
      }).toISOString()
    ).toBe('2025-03-15T09:30:00.000Z');

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'invalid_key',
      })
    ).toBeNull();
  });

  test('computes next month for elapsed numeric day and clamps to month length', async () => {
    freezeNow('2025-03-31T10:00:00.000Z');
    const { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 15,
      }).toISOString()
    ).toBe('2025-04-15T09:30:00.000Z');

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 31,
      }).toISOString()
    ).toBe('2025-04-30T09:30:00.000Z');
  });

  test.each([
    ['first_working_day', '2025-03-03T09:30:00.000Z'],
    ['second_working_day', '2025-03-04T09:30:00.000Z'],
    ['third_working_day', '2025-03-05T09:30:00.000Z'],
    ['first_3_working_days', '2025-03-03T09:30:00.000Z'],
    ['first_4_working_days', '2025-03-03T09:30:00.000Z'],
    ['first_7_working_days', '2025-03-03T09:30:00.000Z'],
    ['two_days_before_early_bird', '2025-03-13T09:30:00.000Z'],
    ['day_before_early_bird', '2025-03-14T09:30:00.000Z'],
    ['early_bird', '2025-03-15T09:30:00.000Z'],
    ['day_after_early_bird', '2025-03-16T09:30:00.000Z'],
    ['two_days_after_early_bird', '2025-03-17T09:30:00.000Z'],
    ['five_days_of_early_bird', '2025-03-11T09:30:00.000Z'],
    ['last_7_days_of_month_end', '2025-03-25T09:30:00.000Z'],
    ['last_5_days_of_month_end', '2025-03-27T09:30:00.000Z'],
    ['last_3_days_of_month_end', '2025-03-29T09:30:00.000Z'],
    ['last_day_of_month_end', '2025-03-31T09:30:00.000Z'],
    ['15', '2025-03-15T09:30:00.000Z'],
  ])('computes monthly option "%s"', async (dayOfMonth, expectedIso) => {
    freezeNow('2025-03-01T08:00:00.000Z');
    const { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth,
      }).toISOString()
    ).toBe(expectedIso);
  });

  test('returns earliest valid monthly candidate for mixed options and null for empty option lists', async () => {
    freezeNow('2025-03-01T08:00:00.000Z');
    let { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'day_after_early_bird, first_working_day, invalid_key',
      }).toISOString()
    ).toBe('2025-03-03T09:30:00.000Z');

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: ' , ',
      })
    ).toBeNull();

    freezeNow('2025-03-20T10:00:00.000Z');
    ({ computeNextRunAt } = await importHelper());
    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'invalid_key, 99',
      })
    ).toBeNull();
  });

  test('uses utc fallback when timezone is blank and default time when schedule time is missing', async () => {
    freezeNow('2025-03-10T10:00:00.000Z');
    const { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'DAILY',
        timezone: '   ',
      }).toISOString()
    ).toBe('2025-03-11T00:00:00.000Z');
  });

  test('returns null for unsupported frequency or invalid timezone', async () => {
    freezeNow('2025-03-10T10:00:00.000Z');
    const { computeNextRunAt } = await importHelper();

    expect(
      computeNextRunAt({
        frequency: 'YEARLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
      })
    ).toBeNull();

    expect(
      computeNextRunAt({
        frequency: 'DAILY',
        scheduleTime: '09:30',
        timezone: 'Invalid/Zone',
      })
    ).toBeNull();
  });

  test('covers the monthly default branch when config returns non-standard keys', async () => {
    freezeNow('2025-03-01T08:00:00.000Z');

    jest.resetModules();
    jest.unstable_mockModule(CONFIG_MODULE_PATH, () => ({
      getMonthlyOptionKeys: () => ['bogus', '15'],
    }));

    const { computeNextRunAt } = await import(HELPER_MODULE_URL);

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'bogus',
      })
    ).toBeNull();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: '15',
      }).toISOString()
    ).toBe('2025-03-15T09:30:00.000Z');
  });

  test('returns null when mocked calendars provide no working day candidates', async () => {
    const buildFakeDate = (dateNumber = 1) => {
      const state = { dateNumber };
      const api = {
        tz: () => api,
        clone: () => buildFakeDate(state.dateNumber),
        hour: () => api,
        minute: () => api,
        second: () => api,
        millisecond: () => api,
        startOf: () => buildFakeDate(1),
        endOf: () => buildFakeDate(30),
        date: (value) => {
          if (value === undefined) return state.dateNumber;
          return buildFakeDate(value);
        },
        day: () => 0,
        add: (amount, unit) => {
          if (unit === 'month') return buildFakeDate(state.dateNumber);
          if (unit === 'day') return buildFakeDate(state.dateNumber + amount);
          return buildFakeDate(state.dateNumber);
        },
        isBefore: () => false,
        utc: () => api,
        toDate: () => new RealDate('2025-03-01T00:00:00.000Z'),
        daysInMonth: () => 30,
      };
      return api;
    };

    jest.resetModules();

    const fakeDayjs = () => buildFakeDate();
    fakeDayjs.extend = jest.fn();

    jest.unstable_mockModule('dayjs', () => ({ default: fakeDayjs }));
    jest.unstable_mockModule('dayjs/plugin/utc.js', () => ({
      default: () => {},
    }));
    jest.unstable_mockModule('dayjs/plugin/timezone.js', () => ({
      default: () => {},
    }));

    const { computeNextRunAt } = await import(HELPER_MODULE_URL);

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'first_working_day',
      })
    ).toBeNull();

    expect(
      computeNextRunAt({
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        timezone: 'UTC',
        dayOfMonth: 'second_working_day',
      })
    ).toBeNull();
  });
});
