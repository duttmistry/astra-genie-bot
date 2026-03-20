/**
 * Compute next_run_at in UTC from schedule config and timezone.
 * DAILY: next run at schedule time today or tomorrow.
 * WEEKLY: next run on the selected day_of_week that comes first (priority = earliest date among all selected days).
 * MONTHLY: next run on the selected day_of_month option that comes first (priority = earliest date among all selected options).
 */
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { getMonthlyOptionKeys } from '../../../utils/schedule-monthly-options.config.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const DAY_ORDER = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 7,
};

/**
 * Parse "HH:mm" to { hours, minutes }
 * @param {string} timeStr - e.g. "09:30"
 * @returns {{ hours: number, minutes: number }}
 */
function parseTime(timeStr) {
  const [h, m] = (timeStr || '00:00').split(':').map(Number);
  return { hours: h || 0, minutes: m || 0 };
}

/**
 * Sample dates for MONTHLY option_key (sample month: March 2025, 31 days; 1st = Saturday).
 * Used for reference; actual date depends on the month passed to getFirstRunDateInMonthForOption.
 *
 * | option_key                    | Sample date (Mar 2025) | Notes                          |
 * |------------------------------|------------------------|--------------------------------|
 * | first_working_day             | 3 (Mon)                | First Mon–Fri                  |
 * | second_working_day            | 4 (Tue)                | 2nd working day               |
 * | third_working_day             | 5 (Wed)                | 3rd working day               |
 * | first_3/4/7_working_days      | 3 (Mon)                | Same as first_working_day     |
 * | two_days_before_early_bird    | 13                     | Fixed                          |
 * | day_before_early_bird         | 14                     | Fixed                          |
 * | early_bird                    | 15                     | Fixed                          |
 * | day_after_early_bird          | 16                     | Fixed                          |
 * | two_days_after_early_bird     | 17                     | Fixed                          |
 * | five_days_of_early_bird       | 11                     | Start of 5-day window         |
 * | last_7_days_of_month_end      | 25                     | First of last 7 days (25–31)  |
 * | last_5_days_of_month_end      | 27                     | First of last 5 days (27–31)  |
 * | last_3_days_of_month_end      | 29                     | First of last 3 days (29–31)  |
 * | last_day_of_month_end         | 31                     | Last day of month             |
 * | numeric (e.g. "15")           | 15                     | That calendar day (capped)     |
 */
function getFirstRunDateInMonthForOption(optionKey, monthStart) {
  if (!optionKey || typeof optionKey !== 'string') return null;
  const key = optionKey.trim().toLowerCase();
  const validKeys = getMonthlyOptionKeys();
  if (!validKeys.includes(key)) {
    // Allow numeric day (e.g. "15") even if not in config (e.g. comma list "first_working_day,15")
    const num = parseInt(key, 10);
    if (!Number.isNaN(num)) {
      const lastDate = monthStart.endOf('month').date();
      if (num >= 1 && num <= lastDate) return monthStart.date(num);
    }
    return null;
  }

  const lastDate = monthStart.endOf('month').date();

  const firstWorkingDay = () => {
    for (let d = 1; d <= lastDate; d++) {
      const dday = monthStart.date(d).day();
      if (dday >= 1 && dday <= 5) return monthStart.date(d);
    }
    /* istanbul ignore next */
    return null;
  };
  const nthWorkingDay = (n) => {
    let count = 0;
    for (let d = 1; d <= lastDate; d++) {
      const dday = monthStart.date(d).day();
      if (dday >= 1 && dday <= 5) {
        count++;
        if (count === n) return monthStart.date(d);
      }
    }
    /* istanbul ignore next */
    return null;
  };

  switch (key) {
    case 'first_working_day':
      return firstWorkingDay();
    case 'second_working_day':
      return nthWorkingDay(2);
    case 'third_working_day':
      return nthWorkingDay(3);
    case 'first_3_working_days':
    case 'first_4_working_days':
    case 'first_7_working_days':
      return firstWorkingDay();
    case 'two_days_before_early_bird':
      return monthStart.date(Math.min(13, lastDate));
    case 'day_before_early_bird':
      return monthStart.date(Math.min(14, lastDate));
    case 'early_bird':
      return monthStart.date(Math.min(15, lastDate));
    case 'day_after_early_bird':
      return monthStart.date(Math.min(16, lastDate));
    case 'two_days_after_early_bird':
      return monthStart.date(Math.min(17, lastDate));
    case 'five_days_of_early_bird':
      return monthStart.date(Math.min(11, lastDate));
    case 'last_7_days_of_month_end':
      return monthStart.date(Math.max(1, lastDate - 6));
    case 'last_5_days_of_month_end':
      return monthStart.date(Math.max(1, lastDate - 4));
    case 'last_3_days_of_month_end':
      return monthStart.date(Math.max(1, lastDate - 2));
    case 'last_day_of_month_end':
      return monthStart.date(lastDate);
    /* istanbul ignore next */
    default: {
      const num = parseInt(key, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= lastDate) {
        return monthStart.date(num);
      }
      return null;
    }
  }
}

/**
 * Compute next run for a single WEEKLY day name; returns dayjs in zone or null.
 */
function nextRunForWeeklyDay(dayName, base, now, hours, minutes) {
  const targetDay = DAY_ORDER[dayName];
  if (targetDay == null) return null;
  const currentDay = base.day();
  const dayjsDayOfWeek = targetDay === 7 ? 0 : targetDay;
  let daysToAdd = dayjsDayOfWeek - currentDay;
  if (daysToAdd < 0) daysToAdd += 7;
  if (daysToAdd === 0 && base.isBefore(now)) daysToAdd = 7;
  const run = base.add(daysToAdd, 'day');
  return run.hour(hours).minute(minutes).second(0).millisecond(0);
}

/**
 * Next run for a single MONTHLY option_key: this month at schedule time, or next month if that date has passed.
 * All dates are in schedule timezone; month boundaries and lastDate are dynamic (28–31 days).
 */
function nextRunForMonthlyOption(optionKey, base, now, hours, minutes) {
  const monthStart = base.startOf('month').clone();
  let runInMonth = getFirstRunDateInMonthForOption(optionKey, monthStart);
  if (!runInMonth) return null;
  runInMonth = runInMonth.hour(hours).minute(minutes).second(0).millisecond(0);
  if (!runInMonth.isBefore(now)) return runInMonth;
  const nextMonthStart = base.add(1, 'month').startOf('month');
  const runNextMonth = getFirstRunDateInMonthForOption(optionKey, nextMonthStart);
  if (!runNextMonth) return null;
  return runNextMonth.hour(hours).minute(minutes).second(0).millisecond(0);
}

/**
 * Compute next run datetime in UTC.
 * - MONTHLY: For each selected day_of_month option (or numeric day), computes the run date in the schedule
 *   timezone for this month or next; next_run_at is the earliest of those dates (whichever comes first).
 *   All month lengths (28–31 days) and option_key rules (first/last working day, early_bird, etc.) are applied.
 * - WEEKLY: next_run_at is the earliest among all selected day_of_week.
 * @param {Object} opts
 * @param {string} opts.frequency - DAILY | WEEKLY | MONTHLY
 * @param {string} opts.scheduleTime - "HH:mm" or "HH:mm:ss"
 * @param {string} [opts.timezone] - IANA timezone e.g. "Asia/Kolkata"
 * @param {string} [opts.dayOfWeek] - "MONDAY" or "MONDAY,WEDNESDAY" (earliest among selected)
 * @param {number|string} [opts.dayOfMonth] - 1-31 or "first_working_day,early_bird" or "first_working_day,15" (earliest among selected)
 * @returns {Date|null} Next run in UTC or null if invalid
 */
export function computeNextRunAt(opts) {
  const { frequency, scheduleTime, timezone: tz = 'UTC', dayOfWeek, dayOfMonth } = opts;
  const { hours, minutes } = parseTime(scheduleTime);

  try {
    const zone = tz && tz.trim() ? tz : 'UTC';
    const now = dayjs().tz(zone);
    const base = now.clone().hour(hours).minute(minutes).second(0).millisecond(0);

    if (frequency === 'DAILY') {
      let run = base;
      if (run.isBefore(now)) run = run.add(1, 'day');
      return run.utc().toDate();
    }

    if (frequency === 'WEEKLY' && dayOfWeek) {
      const dayNames = dayOfWeek
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (dayNames.length === 0) return null;
      const candidates = dayNames
        .map((dayName) => nextRunForWeeklyDay(dayName, base.clone(), now, hours, minutes))
        .filter((d) => d != null);
      if (candidates.length === 0) return null;
      const [firstCandidate, ...remainingCandidates] = candidates;
      const earliest = remainingCandidates.reduce(
        (a, b) => (a.isBefore(b) ? a : b),
        firstCandidate
      );
      return earliest.utc().toDate();
    }

    if (frequency === 'MONTHLY' && dayOfMonth != null) {
      const dayOfMonthStr = String(dayOfMonth).trim();
      const isSingleNumeric = /^\d+$/.test(dayOfMonthStr);

      if (isSingleNumeric) {
        const dayNum = parseInt(dayOfMonthStr, 10);
        const d = Math.min(dayNum, base.daysInMonth());
        let run = base.date(d);
        if (run.isBefore(now)) {
          const nextMonth = base.add(1, 'month');
          run = nextMonth.date(Math.min(dayNum, nextMonth.daysInMonth()));
        }
        return run.utc().toDate();
      }

      // Multiple options or named options: resolve each to a date in this/next month, then take the earliest
      const optionKeys = dayOfMonthStr
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (optionKeys.length === 0) return null;
      const candidates = optionKeys
        .map((key) => nextRunForMonthlyOption(key, base.clone(), now, hours, minutes))
        .filter((d) => d != null);
      if (candidates.length === 0) return null;
      const [firstCandidate, ...remainingCandidates] = candidates;
      const earliest = remainingCandidates.reduce(
        (a, b) => (a.isBefore(b) ? a : b),
        firstCandidate
      );
      return earliest.utc().toDate();
    }

    return null;
  } catch {
    return null;
  }
}
