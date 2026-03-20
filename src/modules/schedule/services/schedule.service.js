/**
 * Report Schedule Service
 * CRUD and next_run_at computation for report schedules
 */
import db from '../../../models/index.js';
import { Op } from 'sequelize';
import { computeNextRunAt } from '../helper/next-run.helper.js';
import { NotFoundError, BadRequestError } from '../../../utils/errors.js';
import {
  DEFAULT_SCHEDULE_TIME,
  MAX_SCHEDULE_OPTIONS_PER_CATEGORY,
} from '../constants/schedule.constants.js';
import {
  getMonthlyOptionKeys,
  validateMonthlyOptionsPerCategory,
} from '../../../utils/schedule-monthly-options.config.js';
import logger from '../../../utils/logger.js';
import { enqueueExportJob, createCachedExportJob } from '../../../services/export-queue.service.js';
import { handleRequestCachingOnEnqueue } from '../../../services/request-cache.service.js';
import { getSiteSettings } from '../../reports/services/site-settings.service.js';
import * as astraReportService from '../../reports/services/astra-report.service.js';

const { ReportSchedule, ReportScheduleJobLog, GbqAppS3SyncLogs } = db;

/** Default timezone when user does not pass timezone */
const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// Weekly scheduler day keys mapping to DB day names
const DAY_KEY_TO_DB_NAME = {
  monday: 'MONDAY',
  tuesday: 'TUESDAY',
  wednesday: 'WEDNESDAY',
  thursday: 'THURSDAY',
  friday: 'FRIDAY',
  saturday: 'SATURDAY',
  sunday: 'SUNDAY',
};

const DB_NAME_TO_DAY_KEY = Object.entries(DAY_KEY_TO_DB_NAME).reduce((acc, [key, dbName]) => {
  acc[dbName] = key;
  return acc;
}, {});

const DAY_OF_WEEK_KEYS = Object.keys(DAY_KEY_TO_DB_NAME);

/** Valid delivery_type keys (lowercase); stored in DB as comma-separated, sorted for consistent uniqueness */
const DELIVERY_TYPE_KEYS = ['entire_excel_report', 'summary'];

/**
 * Build DB value for delivery_type from array (comma-separated, sorted).
 * @param {string[]} arr - e.g. ['entire_excel_report', 'summary']
 * @returns {string|null} e.g. 'entire_excel_report,summary'
 */
function buildDeliveryTypeDbValue(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const normalized = arr
    .map((v) => (v || '').toString().trim().toLowerCase())
    .filter((v) => DELIVERY_TYPE_KEYS.includes(v));
  const unique = [...new Set(normalized)];
  if (unique.length === 0) return null;
  return unique
    .sort((a, b) => DELIVERY_TYPE_KEYS.indexOf(a) - DELIVERY_TYPE_KEYS.indexOf(b))
    .join(',');
}

/**
 * Parse delivery_type from DB (comma-separated) to array for API.
 * @param {string|null} value
 * @returns {string[]}
 */
function parseDeliveryTypeFromDb(value) {
  if (value == null || typeof value !== 'string') return [];
  return value
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v && DELIVERY_TYPE_KEYS.includes(v));
}

/**
 * Normalize email for consistent storage/lookup
 * @param {string} email
 * @returns {string}
 */
function normalizeEmail(email) {
  return (email || '').trim().toLowerCase();
}

/**
 * Normalize dayOfWeek input from API/body or DB:
 * - Accepts string (single key or comma-separated keys / DB names) or array of strings
 * - Returns array of unique lowercase day_key values (monday..sunday), preserving original order
 */
function normalizeDayOfWeekInput(value) {
  if (value == null) return [];

  const rawItems = Array.isArray(value)
    ? value
    : value
        .toString()
        // Allow bracketed string formats like "[monday, tuesday]"
        .replace(/[\[\]]/g, '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

  const normalized = [];

  for (const item of rawItems) {
    if (!item) continue;
    const lower = item.toString().trim().toLowerCase();

    // If already a known day_key, keep as-is
    if (DAY_OF_WEEK_KEYS.includes(lower)) {
      if (!normalized.includes(lower)) normalized.push(lower);
      continue;
    }

    // If looks like DB day name (MONDAY...), map back to key
    const upper = item.toString().trim().toUpperCase();
    if (DB_NAME_TO_DAY_KEY[upper]) {
      const key = DB_NAME_TO_DAY_KEY[upper];
      if (!normalized.includes(key)) normalized.push(key);
    }
  }

  return normalized;
}

/**
 * Build DB value for day_of_week from day_key array (comma-separated DB names).
 * Example: ['monday','wednesday'] → 'MONDAY,WEDNESDAY'
 */
function buildDayOfWeekDbValue(dayKeys) {
  if (!Array.isArray(dayKeys) || dayKeys.length === 0) return null;
  const dbNames = dayKeys.map((k) => DAY_KEY_TO_DB_NAME[k]).filter(Boolean);
  if (dbNames.length === 0) return null;
  return dbNames.join(',');
}

/**
 * Normalize dayOfMonth input from API/body or DB:
 * - Accepts string (single option_key or comma-separated) or array of strings
 * - Returns array of unique lowercase option_key values, preserving order (valid keys from utils config)
 */
function normalizeDayOfMonthInput(value) {
  const validKeys = getMonthlyOptionKeys();
  if (value == null) return [];

  const rawItems = Array.isArray(value)
    ? value
    : value
        .toString()
        .replace(/[\[\]]/g, '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

  const normalized = [];
  for (const item of rawItems) {
    const lower = item.toString().trim().toLowerCase();
    if (validKeys.includes(lower) && !normalized.includes(lower)) {
      normalized.push(lower);
    }
  }
  return normalized;
}

/**
 * Build DB value for day_of_month from option_key array (comma-separated).
 * Example: ['first_working_day', 'early_bird'] → 'first_working_day,early_bird'
 */
function buildDayOfMonthDbValue(optionKeys) {
  const validKeys = getMonthlyOptionKeys();
  if (!Array.isArray(optionKeys) || optionKeys.length === 0) return null;
  const valid = optionKeys.filter((k) => validKeys.includes(k));
  if (valid.length === 0) return null;
  return valid.join(',');
}

/**
 * Build "HH:mm:ss" for PostgreSQL TIME column (avoids Date → ISO string mismatch)
 */
function toTimeString(timeStr) {
  const [hours, minutes] = (timeStr || '00:00').split(':').map(Number);
  const h = Math.min(23, Math.max(0, hours || 0));
  const m = Math.min(59, Math.max(0, minutes || 0));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

/**
 * Normalize frequency to uppercase (DB stores DAILY, WEEKLY, MONTHLY)
 */
function normalizeFrequency(f) {
  return (f || '').toString().trim().toUpperCase();
}

/**
 * Map request body (camelCase) to DB columns (snake_case).
 * DAILY: only schedule time; WEEKLY: day_of_week; MONTHLY: day_of_month (irrelevant fields stored as null).
 */
function toDbCreate(body) {
  const timeStr = body.scheduleTime || DEFAULT_SCHEDULE_TIME;
  const timezone = (body.timezone || '').trim() || DEFAULT_TIMEZONE;
  const frequency = normalizeFrequency(body.frequency);

  const record = {
    user_email: normalizeEmail(body.userEmail),
    report_type: (body.reportType || '').trim(),
    frequency,
    schedule_time: toTimeString(timeStr),
    timezone,
    day_of_week:
      frequency === 'WEEKLY'
        ? buildDayOfWeekDbValue(normalizeDayOfWeekInput(body.dayOfWeek)) || null
        : null,
    // For MONTHLY store comma-separated option_key values (same pattern as day_of_week)
    day_of_month:
      frequency === 'MONTHLY'
        ? buildDayOfMonthDbValue(normalizeDayOfMonthInput(body.dayOfMonth)) || null
        : null,
    is_active: true,
    delivery_type: buildDeliveryTypeDbValue(body.deliveryType) ?? null,
    filters: body.filters && typeof body.filters === 'object' ? body.filters : null,
    last_run_at: null,
    next_run_at: null,
    deleted_at: null,
  };

  record.next_run_at = computeNextRunAt({
    frequency: record.frequency,
    scheduleTime: timeStr,
    timezone,
    // For WEEKLY: pass all selected days; helper picks earliest (priority date)
    dayOfWeek: frequency === 'WEEKLY' ? record.day_of_week : null,
    // For MONTHLY: pass all selected option_keys; helper picks earliest (priority date)
    dayOfMonth: frequency === 'MONTHLY' ? record.day_of_month : null,
  });

  return record;
}

/**
 * Map request body to update payload (only provided fields).
 * Does not set next_run_at here; caller should set it when time-related fields change.
 */
function toDbUpdate(body) {
  const updates = {};
  if (body.filters !== undefined) {
    updates.filters = body.filters && typeof body.filters === 'object' ? body.filters : null;
  }
  if (body.userEmail !== undefined) updates.user_email = normalizeEmail(body.userEmail);
  if (body.reportType !== undefined) updates.report_type = (body.reportType || '').trim();
  if (body.reportRank !== undefined) updates.report_rank = body.reportRank ?? null;
  if (body.deliveryType !== undefined)
    updates.delivery_type = buildDeliveryTypeDbValue(body.deliveryType) ?? null;
  if (body.frequency !== undefined) {
    updates.frequency = normalizeFrequency(body.frequency);
    const freq = updates.frequency;
    if (freq === 'DAILY') {
      updates.day_of_week = null;
      updates.day_of_month = null;
    } else if (freq === 'WEEKLY') {
      updates.day_of_month = null;
      if (body.dayOfWeek !== undefined) {
        updates.day_of_week =
          buildDayOfWeekDbValue(normalizeDayOfWeekInput(body.dayOfWeek)) || null;
      }
    } else if (freq === 'MONTHLY') {
      updates.day_of_week = null;
      if (body.dayOfMonth !== undefined) {
        updates.day_of_month =
          buildDayOfMonthDbValue(normalizeDayOfMonthInput(body.dayOfMonth)) ?? null;
      }
    }
  }
  if (body.scheduleTime !== undefined) {
    updates.schedule_time = toTimeString(body.scheduleTime || DEFAULT_SCHEDULE_TIME);
  }
  if (body.timezone !== undefined) {
    updates.timezone = (body.timezone || '').trim() || DEFAULT_TIMEZONE;
  }
  if (body.frequency === undefined) {
    if (body.dayOfWeek !== undefined) {
      updates.day_of_week = buildDayOfWeekDbValue(normalizeDayOfWeekInput(body.dayOfWeek)) || null;
    }
    if (body.dayOfMonth !== undefined) {
      updates.day_of_month =
        buildDayOfMonthDbValue(normalizeDayOfMonthInput(body.dayOfMonth)) ?? null;
    }
  }
  if (body.is_active !== undefined) updates.is_active = body.is_active;
  return updates;
}

/**
 * Normalize schedule_time from DB (Date or string "HH:mm:ss" / "HH:mm") to "HH:mm"
 */
function scheduleTimeToHHmm(value) {
  if (value instanceof Date) {
    return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
  }
  if (typeof value === 'string') {
    const part = value.split(':').slice(0, 2).join(':');
    return part || '00:00';
  }
  return null;
}

/**
 * Compute next_run_at from row state + optional update overrides
 */
function computeNextRunFromRow(row, updates = {}) {
  const scheduleTime =
    updates.schedule_time != null
      ? typeof updates.schedule_time === 'string'
        ? updates.schedule_time.slice(0, 5)
        : scheduleTimeToHHmm(updates.schedule_time)
      : scheduleTimeToHHmm(row.schedule_time);
  if (!scheduleTime || !row.frequency) return null;
  const timezone =
    updates.timezone !== undefined
      ? updates.timezone || DEFAULT_TIMEZONE
      : row.timezone || DEFAULT_TIMEZONE;
  const freq = updates.frequency ?? row.frequency;
  return computeNextRunAt({
    frequency: freq,
    scheduleTime,
    timezone,
    // Pass all selected days/options; helper picks earliest (priority date)
    dayOfWeek: freq === 'WEEKLY' ? (updates.day_of_week ?? row.day_of_week) : null,
    dayOfMonth: freq === 'MONTHLY' ? (updates.day_of_month ?? row.day_of_month) : null,
  });
}

/**
 * Validate frequency-specific fields (for create/update); frequency compared case-insensitively.
 * @param {Object} body - { frequency, scheduleTime, dayOfWeek, dayOfMonth }
 * @throws {BadRequestError}
 */
export function validateFrequencyFields(body) {
  const freq = normalizeFrequency(body.frequency);
  const { scheduleTime, dayOfWeek, dayOfMonth } = body;
  if (!freq || !scheduleTime) return;

  if (freq === 'WEEKLY' && !dayOfWeek) {
    throw new BadRequestError('dayOfWeek is required for WEEKLY frequency', 'VALIDATION_ERROR');
  }
  if (freq === 'WEEKLY') {
    const keys = normalizeDayOfWeekInput(dayOfWeek);
    if (!keys.length) {
      throw new BadRequestError(
        'At least one valid dayOfWeek (monday..sunday) is required for WEEKLY frequency',
        'VALIDATION_ERROR'
      );
    }
    if (keys.length > MAX_SCHEDULE_OPTIONS_PER_CATEGORY) {
      throw new BadRequestError(
        `You can select a maximum of ${MAX_SCHEDULE_OPTIONS_PER_CATEGORY} days for WEEKLY frequency`,
        'VALIDATION_ERROR'
      );
    }
  }
  if (freq === 'MONTHLY') {
    const monthKeys = normalizeDayOfMonthInput(dayOfMonth);
    if (monthKeys.length === 0) {
      throw new BadRequestError(
        'At least one valid dayOfMonth (option_key) is required for MONTHLY frequency',
        'VALIDATION_ERROR'
      );
    }
    const result = validateMonthlyOptionsPerCategory(monthKeys);
    if (!result.valid) {
      throw new BadRequestError(result.error, 'VALIDATION_ERROR');
    }
  }
}

/**
 * Create a new schedule
 * @param {Object} body - Create body (userEmail, reportType, frequency, scheduleTime, etc.)
 * @returns {Promise<Object>} Created schedule (plain object with camelCase for API)
 */
export async function createSchedule(body) {
  validateFrequencyFields(body);
  const record = toDbCreate(body);

  // One entry per user + report_type; delivery_type stores comma-separated values on that single row
  const existingSchedule = await ReportSchedule.findOne({
    where: {
      user_email: record.user_email,
      report_type: record.report_type,
      deleted_at: null,
    },
  });

  if (existingSchedule) {
    throw new BadRequestError(
      'A schedule already exists for this report type. Please delete or update the existing schedule first.',
      'DUPLICATE_SCHEDULE'
    );
  }

  // If there's a soft-deleted record for same user + report_type, remove it before creating
  const softDeletedSchedule = await ReportSchedule.findOne({
    where: {
      user_email: record.user_email,
      report_type: record.report_type,
      [Op.not]: { deleted_at: null },
    },
  });

  // If soft-deleted record exists, permanently delete it before creating new one
  if (softDeletedSchedule) {
    await softDeletedSchedule.destroy({ force: true });
  }

  const created = await ReportSchedule.create(record);
  return toApiSchedule(created);
}

/**
 * Update schedule by id
 * @param {string|number} id - Schedule id
 * @param {Object} body - Update body (partial)
 * @param {string} userEmail - Requester email (must own the schedule)
 * @returns {Promise<Object>}
 */
export async function updateSchedule(id, body, userEmail) {
  const scheduleId = typeof id === 'string' ? parseInt(id, 10) : id;
  if (Number.isNaN(scheduleId)) {
    throw new BadRequestError('Invalid schedule id', 'VALIDATION_ERROR');
  }

  const row = await ReportSchedule.findByPk(scheduleId);
  if (!row) {
    throw new NotFoundError('Schedule not found', 'NOT_FOUND');
  }
  if (row.deleted_at !== null) {
    throw new NotFoundError('Schedule has been deleted', 'NOT_FOUND');
  }
  if (normalizeEmail(row.user_email) !== normalizeEmail(userEmail)) {
    throw new BadRequestError('Schedule does not belong to this user', 'FORBIDDEN');
  }

  const merged = {
    frequency: row.frequency,
    scheduleTime: scheduleTimeToHHmm(row.schedule_time) || DEFAULT_SCHEDULE_TIME,
    dayOfWeek: row.day_of_week,
    dayOfMonth: row.day_of_month,
    timezone: row.timezone ?? undefined,
    ...body,
  };
  validateFrequencyFields(merged);

  const updates = toDbUpdate(body);
  if (Object.keys(updates).length === 0) {
    return toApiSchedule(row);
  }
  const timeRelated =
    updates.frequency !== undefined ||
    updates.schedule_time !== undefined ||
    updates.timezone !== undefined ||
    updates.day_of_week !== undefined ||
    updates.day_of_month !== undefined;
  if (timeRelated) {
    const next = computeNextRunFromRow(row, updates);
    if (next) updates.next_run_at = next;
  }
  await row.update(updates);
  return toApiSchedule(row);
}

/**
 * Get schedules by user email (optionally filter by is_active)
 * Excludes soft-deleted schedules (where deleted_at is not null)
 * @param {string} userEmail
 * @param {{ is_active?: boolean }} [options]
 * @returns {Promise<Array<Object>>}
 */
export async function getSchedulesByUser(userEmail, options = {}) {
  const where = {
    user_email: normalizeEmail(userEmail),
    deleted_at: null, // Exclude soft-deleted records
  };
  if (options.is_active !== undefined) {
    where.is_active = options.is_active;
  }
  const rows = await ReportSchedule.findAll({
    where,
    order: [
      ['next_run_at', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return rows.map(toApiSchedule);
}

/**
 * Set is_active for a schedule (disable/enable)
 * @param {string|number} id
 * @param {boolean} isActive
 * @param {string} userEmail
 * @returns {Promise<Object>}
 */
export async function setScheduleActive(id, isActive, userEmail) {
  const scheduleId = typeof id === 'string' ? parseInt(id, 10) : id;
  if (Number.isNaN(scheduleId)) {
    throw new BadRequestError('Invalid schedule id', 'VALIDATION_ERROR');
  }

  const row = await ReportSchedule.findByPk(scheduleId);
  if (!row) {
    throw new NotFoundError('Schedule not found', 'NOT_FOUND');
  }
  if (row.deleted_at !== null) {
    throw new NotFoundError('Schedule has been deleted', 'NOT_FOUND');
  }
  if (normalizeEmail(row.user_email) !== normalizeEmail(userEmail)) {
    throw new BadRequestError('Schedule does not belong to this user', 'FORBIDDEN');
  }

  await row.update({ is_active: isActive });
  return toApiSchedule(row);
}

/**
 * Delete schedule by id (must belong to user)
 * Performs soft delete by setting deleted_at timestamp
 * @param {string|number} id
 * @param {string} userEmail
 * @returns {Promise<Object>} Deleted summary
 */
export async function deleteSchedule(id, userEmail) {
  const scheduleId = typeof id === 'string' ? parseInt(id, 10) : id;
  if (Number.isNaN(scheduleId)) {
    throw new BadRequestError('Invalid schedule id', 'VALIDATION_ERROR');
  }

  const row = await ReportSchedule.findByPk(scheduleId);
  if (!row) {
    throw new NotFoundError('Schedule not found', 'NOT_FOUND');
  }
  if (normalizeEmail(row.user_email) !== normalizeEmail(userEmail)) {
    throw new BadRequestError('Schedule does not belong to this user', 'FORBIDDEN');
  }

  const out = toApiSchedule(row);

  // Soft delete: set deleted_at instead of destroying the record
  await row.update({ deleted_at: new Date() });
  return out;
}

/**
 * Check if the given day of week matches current day (case-insensitive).
 * dayOfWeek is a comma-separated string of DB names: "MONDAY,TUESDAY,FRIDAY"
 * @param {string} dayOfWeekStr - Comma-separated day names (e.g., "MONDAY,WEDNESDAY")
 * @returns {boolean}
 */
function isCurrentDayOfWeek(dayOfWeekStr) {
  if (!dayOfWeekStr) return false;
  const now = new Date();
  const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const currentDayName = dayNames[now.getDay()];
  const scheduledDays = dayOfWeekStr.split(',').map((d) => d.trim().toUpperCase());
  return scheduledDays.includes(currentDayName);
}

/**
 * Check if schedule should run based on frequency and current date.
 * @param {Object} row - ReportSchedule row
 * @returns {boolean} True if schedule matches current frequency rules
 */
function shouldRunBasedOnFrequency(row) {
  const frequency = (row.frequency || '').toUpperCase();

  if (frequency === 'DAILY') {
    // DAILY: Always run if next_run_at has passed
    return true;
  }

  if (frequency === 'WEEKLY') {
    // WEEKLY: Only run if today is one of the scheduled days
    return isCurrentDayOfWeek(row.day_of_week);
  }

  if (frequency === 'MONTHLY') {
    // MONTHLY: next_run_at is already computed in schedule timezone with correct option→date logic.
    // If next_run_at <= now we are due; no extra day check needed (avoids duplicate logic and TZ bugs).
    return true;
  }

  return false;
}

/**
 * Process any schedules that are due (next_run_at <= now).  This method will
 * enqueue an export job for each due schedule and update the schedule row with
 * the new last_run_at / next_run_at timestamps.  Any filters stored on the
 * schedule will be passed through the job payload. Jobs are marked
 * `is_report_schedule` so they can be identified in export_jobs.
 *
 * Frequency-aware checks:
 * - DAILY: Runs whenever next_run_at has passed
 * - WEEKLY: Runs only on configured day_of_week
 * - MONTHLY: Runs only on configured day_of_month
 *
 * Returns an object containing the number of schedules processed.
 */
const REPORT_SCHEDULE_REQUIRE_FRESH_DATA_KEY = 'report_schedule_require_fresh_data';
const REPORT_SCHEDULE_GBQ_JOB_MAPPING_KEY = 'report_schedule_gbq_job_mapping';

const DEFAULT_REPORT_KEY_TO_GBQ_JOB_NAME = {
  astra_report: 'ASTRA_REPORT',
  daily_call_report: 'DAILY_CALL_REPORT',
  call_and_rcpa_report: 'CALL_RCPA',
  sample_and_promo_report: 'SAMPLE_AND_PROMO',
  campaign_report: 'CAMPAIGN_REPORT',
};

export async function processDueSchedules() {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  let requireFreshData = false;
  /** @type {Record<string, string>} */
  let reportKeyToGbqJobName = { ...DEFAULT_REPORT_KEY_TO_GBQ_JOB_NAME };
  try {
    const settings = await getSiteSettings([
      REPORT_SCHEDULE_REQUIRE_FRESH_DATA_KEY,
      REPORT_SCHEDULE_GBQ_JOB_MAPPING_KEY,
    ]);
    requireFreshData = (settings[REPORT_SCHEDULE_REQUIRE_FRESH_DATA_KEY] || '').trim() === '1';

    const mappingRaw = settings[REPORT_SCHEDULE_GBQ_JOB_MAPPING_KEY];
    if (mappingRaw) {
      try {
        const parsed = JSON.parse(mappingRaw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          reportKeyToGbqJobName = parsed;
        }
      } catch (parseErr) {
        logger.warn('Invalid report_schedule_gbq_job_mapping JSON, using default', {
          error: parseErr.message,
        });
      }
    }
  } catch (err) {
    logger.warn(
      'Could not read report_schedule_require_fresh_data from site_settings, assuming 0',
      {
        error: err.message,
      }
    );
  }

  // fetch active, non-deleted schedules due to run (within startDate..endDate window)
  const startDate = startOfDay;
  const endDate = new Date(startOfDay);
  endDate.setDate(endDate.getDate() + 1);
  const rows = await ReportSchedule.findAll({
    where: {
      is_active: true,
      deleted_at: null,
      next_run_at: {
        [Op.gte]: startDate,
        [Op.lt]: endDate,
      },
    },
  });

  let processed = 0;
  for (const row of rows) {
    /** @type {import('sequelize').Model|null} */
    let jobLog = null;
    try {
      logger.info('Schedule row considered for processing', {
        scheduleId: row.id,
        nextRunAt: row.next_run_at,
        isActive: row.is_active,
      });
      // Check if schedule should run based on frequency and current day
      if (!shouldRunBasedOnFrequency(row)) {
        logger.info('Schedule skipped due to frequency/day mismatch', {
          scheduleId: row.id,
          frequency: row.frequency,
          currentDate: now.toISOString().split('T')[0],
        });
        continue;
      }

      // Optional freshness gate (site_settings.report_schedule_require_fresh_data = 1):
      // Only run if gbq_app_s3_sync_logs has at least one row for this report with app_ended_at today,
      // and every such row has mv_refresh_status = 'COMPLETED' (case-insensitive).
      if (requireFreshData) {
        const reportKey = row.report_type;
        const gbqJobName = reportKeyToGbqJobName?.[reportKey];

        const endOfDay = new Date(startOfDay);
        endOfDay.setDate(endOfDay.getDate() + 1);

        const processNameWhere = gbqJobName
          ? { [Op.or]: [{ process_name: reportKey }, { process_name: gbqJobName }] }
          : { process_name: reportKey };

        const todayRows = await GbqAppS3SyncLogs.findAll({
          where: {
            ...processNameWhere,
            app_ended_at: {
              [Op.gte]: startOfDay,
              [Op.lt]: endOfDay,
            },
          },
          order: [['app_ended_at', 'DESC']],
          raw: true,
        });

        if (!todayRows || todayRows.length === 0) {
          logger.info(
            'Schedule skipped - no gbq_app_s3_sync_logs row with app_ended_at today for report',
            {
              scheduleId: row.id,
              reportKey,
              startOfDay: startOfDay.toISOString(),
            }
          );
          continue;
        }

        const allCompleted = todayRows.every(
          (r) => r.mv_refresh_status && String(r.mv_refresh_status).toLowerCase() === 'completed'
        );
        if (!allCompleted) {
          const notCompleted = todayRows.filter(
            (r) => !r.mv_refresh_status || String(r.mv_refresh_status).toLowerCase() !== 'completed'
          );
          logger.info(
            'Schedule skipped - not all gbq_app_s3_sync_logs rows for today have mv_refresh_status COMPLETED',
            {
              scheduleId: row.id,
              reportKey,
              startOfDay: startOfDay.toISOString(),
              totalToday: todayRows.length,
              notCompletedCount: notCompleted.length,
              notCompletedStatuses: notCompleted.map((r) => r.mv_refresh_status),
            }
          );
          continue;
        }
      }

      // Create job log first for full audit trail
      jobLog = await ReportScheduleJobLog.create({
        report_schedule_id: row.id,
        export_job_id: null,
        status: 'queued',
        started_at: now,
        completed_at: null,
        error_message: null,
      });

      const email = row.user_email;
      const reportKey = row.report_type;
      const filters = row.filters || {};

      // Resolve role/hierarchy for cache key (same semantics as on-demand reports)
      const monthFilter =
        filters?.month != null && String(filters.month).trim() !== ''
          ? String(filters.month).trim().toLowerCase()
          : null;
      let resolvedRole;
      let resolvedHierarchy;
      let resolvedIsAdmin;
      try {
        const adminResult = await astraReportService.getAdminPositionFromEmail(email);
        if (adminResult) {
          resolvedRole = adminResult.role;
          resolvedHierarchy = { ...adminResult };
          delete resolvedHierarchy.role;
          resolvedIsAdmin = resolvedRole === 'ADMIN';
        } else {
          const userResult = await astraReportService.getPositionFromEmail(email, monthFilter);
          resolvedRole = userResult.role;
          resolvedHierarchy = { ...userResult };
          delete resolvedHierarchy.role;
          resolvedIsAdmin = false;
        }
      } catch (roleErr) {
        logger.error('Role resolution failed for scheduled report', {
          scheduleId: row.id,
          email,
          error: roleErr.message,
        });
        await jobLog.update({
          status: 'failed',
          completed_at: new Date(),
          error_message: roleErr.message || 'Failed to resolve user role/hierarchy',
        });
        continue;
      }

      const cacheResult = await handleRequestCachingOnEnqueue({
        email,
        reportKey,
        filters,
        isAdmin: resolvedIsAdmin,
      });

      if (cacheResult?.fromCache && (cacheResult.sharepoint_url || cacheResult.filename)) {
        // Cache hit: create completed export_jobs row and link to job log (schedule: pending_report + is_report_schedule true)
        const cachedJobId = await createCachedExportJob({
          email,
          reportKey,
          filters,
          isAdmin: resolvedIsAdmin,
          sharepointUrl: cacheResult.sharepoint_url || null,
          filename: cacheResult.filename || null,
          isReportSchedule: true,
        });
        // Ensure report_schedule_job_logs gets export_job_id when served from cache
        await jobLog.update({
          export_job_id: cachedJobId,
          status: 'completed',
          completed_at: now,
          sharepoint_url: cacheResult.sharepoint_url || null,
          file_name: cacheResult.filename || null,
        });
        logger.info('Schedule served from cached request, export job logged', {
          scheduleId: row.id,
          reportKey,
          reportScheduleJobLogId: jobLog.id,
          cachedJobId,
        });
        const next = computeNextRunFromRow(row);
        await row.update({ last_run_at: now, next_run_at: next });
        processed += 1;
        continue;
      }

      // Cache miss or no valid cache: enqueue export job
      const payload = {
        email,
        reportKey,
        filters,
        routeVersion: 'v4',
        isReportSchedule: true,
        isAdmin: resolvedIsAdmin,
        role: resolvedRole,
        hierarchy: resolvedHierarchy,
      };
      const jobId = await enqueueExportJob(payload, {
        scheduleId: row.id,
        reportScheduleJobLogId: jobLog.id,
      });

      await jobLog.update({ export_job_id: jobId });

      const next = computeNextRunFromRow(row);
      await row.update({ last_run_at: now, next_run_at: next });
      processed += 1;
    } catch (err) {
      logger.error('Error processing scheduled report', {
        scheduleId: row.id,
        error: err.message,
        stack: err.stack,
      });
      // Best-effort mark job log as failed if we created one
      if (jobLog) {
        try {
          await jobLog.update({
            status: 'failed',
            completed_at: new Date(),
            error_message: err.message || 'Error enqueuing scheduled report',
          });
        } catch (logErr) {
          logger.error('Failed to update report schedule job log after scheduler error', {
            scheduleId: row.id,
            reportScheduleJobLogId: jobLog.id,
            error: logErr.message,
          });
        }
      }
    }
  }

  return { processed };
}

/**
 * Convert DB row to API-friendly object (camelCase, schedule_time as "HH:mm").
 * DAILY: only reportType, frequency, scheduleTime, timezone, etc. (no dayOfWeek/dayOfMonth).
 * WEEKLY: include dayOfWeek; MONTHLY: include dayOfMonth.
 */
function toApiSchedule(row) {
  const r = row.get ? row.get({ plain: true }) : row;
  const timeStr =
    scheduleTimeToHHmm(r.schedule_time) ||
    (typeof r.schedule_time === 'string' ? r.schedule_time.slice(0, 5) : '00:00');
  const frequency = (r.frequency || '').toString().toUpperCase();
  const out = {
    id: r.id,
    userEmail: r.user_email,
    reportType: r.report_type,
    frequency: r.frequency,
    scheduleTime: timeStr,
    timezone: r.timezone ?? DEFAULT_TIMEZONE,
    isActive: r.is_active,
    deliveryType: (() => {
      const arr = parseDeliveryTypeFromDb(r.delivery_type);
      return arr.length ? arr : undefined;
    })(),
    filters: r.filters ?? undefined,
    lastRunAt: r.last_run_at ?? undefined,
    nextRunAt: r.next_run_at ?? undefined,
    deletedAt: r.deleted_at ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (frequency === 'WEEKLY') {
    out.dayOfWeek = r.day_of_week ?? undefined;
  }
  if (frequency === 'MONTHLY') {
    out.dayOfMonth = r.day_of_month ?? undefined;
  }
  return out;
}

export default {
  createSchedule,
  updateSchedule,
  getSchedulesByUser,
  setScheduleActive,
  deleteSchedule,
  validateFrequencyFields,
  processDueSchedules,
};
