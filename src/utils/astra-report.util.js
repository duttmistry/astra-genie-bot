import { Op } from 'sequelize';
import db from '../models/index.js';
import dayjs from 'dayjs';
import { nanoid } from 'nanoid';
import { format, toZonedTime } from 'date-fns-tz';

//#region [Role Wise Materialized View Name Map]
export const ROLE_MV_MAP = {
  PSR: 'mv_tm_astra_report',
  ASM: 'mv_asm_astra_report',
  RSM: 'mv_rsm_astra_report',
};

export const ROLE_S3_MV_MAP = {
  PSR: 'mv_tm_astra_report_s3',
  ASM: 'mv_asm_astra_report_s3',
  RSM: 'mv_rsm_astra_report_s3',
};

export const ASTRA_REPORT_ROLES = ['PSR', 'ASM', 'RSM'];

export const resolveMVName = (role) => {
  const mvName = ROLE_MV_MAP[String(role).toUpperCase()];
  if (!mvName) {
    throw new Error(`Invalid role provided: ${role}`);
  }
  return `gg_india_sfe.${mvName}`;
};

export const resolveS3MVName = (role) => {
  const mvName = ROLE_S3_MV_MAP[String(role).toUpperCase()];
  if (!mvName) {
    throw new Error(`Invalid role provided: ${role}`);
  }
  return `gg_india_sfe.${mvName}`;
};
//#endregion [Role Wise Materialized View Name Map]

//#region [Astra Report Column Map]
export const STATIC_ASTRA_REPORT_COLUMNS = [
  { key: 'time_key', header: 'Time Key', width: 15 },

  { key: 'tm_position_id', header: 'TM Position ID', width: 18 },
  { key: 'tm_position_name', header: 'TM Position Name', width: 25 },
  { key: 'tm_id', header: 'TM ID', width: 12 },
  { key: 'tm_name', header: 'TM Name', width: 22 },

  { key: 'vertical', header: 'Cluster / Vertical', width: 18 },
  { key: 'division_code', header: 'Division Code', width: 15 },
  { key: 'division_name', header: 'Division Name', width: 22 },

  { key: 'tm_hq_id', header: 'TM HQ ID', width: 15 },
  { key: 'tm_hq_name', header: 'TM HQ Name', width: 22 },

  { key: 'asm_position_id', header: 'ASM Position ID', width: 18 },
  { key: 'asm_position_name', header: 'Asm Position Name', width: 25 },
  { key: 'asm_id', header: 'ASM ID', width: 12 },
  { key: 'asm_name', header: 'ASM Name', width: 22 },

  { key: 'rsm_position_id', header: 'RSM Position ID', width: 18 },
  { key: 'rsm_position_name', header: 'Rsm Position Name', width: 25 },
  { key: 'rsm_id', header: 'RSM ID', width: 12 },
  { key: 'rsm_name', header: 'RSM Name', width: 22 },
  { key: 'rsm_category', header: 'RSM Category', width: 22 },

  { key: 'sm_position_id', header: 'SM Position ID', width: 18 },
  { key: 'sm_position_name', header: 'SM Position Name', width: 25 },
  { key: 'sm_id', header: 'SM ID', width: 12 },
  { key: 'sm_name', header: 'SM Name', width: 22 },

  { key: 'state', header: 'State', width: 15 },
];
//#endregion [Astra Report Column Map]

//#region [Month Filter Map]

const formatDateOnly = (date) => date.toISOString().split('T')[0];

// Start of Month (UTC-safe)
const startOfMonth = (offset = 0) => {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
  return formatDateOnly(date);
};

// End of Month (UTC-safe)
const endOfMonth = (offset = 0) => {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset + 1, 0));
  return formatDateOnly(date);
};

/* =========================================================
   QUARTER HELPERS
========================================================= */

const startOfQuarter = (offset = 0) => {
  const now = new Date();
  const currentQuarter = Math.floor(now.getUTCMonth() / 3);
  const quarterStartMonth = currentQuarter * 3 - offset * 3;

  return formatDateOnly(new Date(Date.UTC(now.getUTCFullYear(), quarterStartMonth, 1)));
};

const endOfQuarter = (offset = 0) => {
  const now = new Date();
  const currentQuarter = Math.floor(now.getUTCMonth() / 3);
  const quarterEndMonth = currentQuarter * 3 - offset * 3 + 3;

  return formatDateOnly(new Date(Date.UTC(now.getUTCFullYear(), quarterEndMonth, 0)));
};

/** Valid month filter keys supported by BUILD_TIME_KEY_MONTH_FILTER (for validation) */
export const VALID_MONTH_FILTER_KEYS = [
  'current_month',
  'last_month',
  '2_months_ago',
  'last_2_month',
  'last_3_month',
  '6_months_ago',
  'rolling_quarter',
  'current_quarter',
  'last_quarter',
  'all',
];

// Month Filter
export const BUILD_TIME_KEY_MONTH_FILTER = (timeFilter) => {
  switch (timeFilter?.toLowerCase()) {
    case 'current_month':
      return {
        time_key: {
          [Op.between]: [startOfMonth(0), endOfMonth(0)],
        },
      };

    case 'last_month':
      return {
        time_key: {
          [Op.between]: [startOfMonth(1), endOfMonth(1)],
        },
      };

    case '2_months_ago':
      return {
        time_key: {
          [Op.between]: [startOfMonth(2), endOfMonth(2)],
        },
      };

    case 'last_2_month':
      return {
        time_key: {
          [Op.between]: [startOfMonth(2), endOfMonth(1)],
        },
      };

    case 'last_3_month':
      return {
        time_key: {
          [Op.between]: [startOfMonth(3), endOfMonth(1)],
        },
      };

    case '6_months_ago':
      return {
        time_key: {
          [Op.between]: [startOfMonth(6), endOfMonth(0)],
        },
      };

    /* ------------------ QUARTER FILTERS ------------------ */

    // Current rolling quarter: last 3 calendar months including current month
    // Example: if today is in April, this covers Feb 1st to Apr 30th
    case 'rolling_quarter':
      return {
        time_key: {
          [Op.between]: [startOfMonth(2), endOfMonth(0)],
        },
      };

    case 'current_quarter':
      return {
        time_key: {
          [Op.between]: [startOfQuarter(0), endOfQuarter(0)],
        },
      };

    case 'last_quarter':
      return {
        time_key: {
          [Op.between]: [startOfQuarter(1), endOfQuarter(1)],
        },
      };

    case 'all':
    case 'All':
    default:
      return {};
  }
};

/**
 * Whether the month filter should apply time_key (exclude 'all' / empty).
 * Use when building PCHierarchy or report queries so data is month-wise.
 * @param {string|null|undefined} monthFilter - e.g. current_month, last_month, all
 * @returns {boolean}
 */
export const isMonthFilterActive = (monthFilter) => {
  if (monthFilter == null || typeof monthFilter !== 'string') return false;
  const normalized = String(monthFilter).trim().toLowerCase();
  return normalized.length > 0 && normalized !== 'all';
};
//

//#endregion [Month Filter Map]

//#region [GBQ Helpers]
export const normalizeEmail = (email) => {
  return email.trim().toLowerCase();
};

export const distinctValues = (rows, key) => {
  return [...new Set(rows.map((r) => r[key]).filter(Boolean))];
};

/**
 * Distinct position/alignment IDs by composite key (idKey + empCodeKey).
 * Deduplicates rows by (id, emp_code) then returns unique id values.
 * @param {Array<Object>} rows - Raw rows
 * @param {string} idKey - Column for position/alignment ID (e.g. 'emp_position_code', 'asm_alignment_id')
 * @param {string} empCodeKey - Column for emp code (e.g. 'employee_cd', 'asm_emp_code')
 * @returns {Array<number|string>} Unique id values
 */
export const distinctValuesByCompositeKey = (rows, idKey, empCodeKey) => {
  const seenPairs = new Set();
  const ids = new Set();
  for (const row of rows) {
    const id = row[idKey];
    const empCode = row[empCodeKey];
    const pairKey = `${id}_${empCode}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    if (id != null && id !== '') ids.add(id);
  }
  return Array.from(ids);
};

export const emailWhere = (column, email) => {
  return db.sequelize.where(
    db.sequelize.fn('LOWER', db.sequelize.fn('TRIM', db.sequelize.col(column))),
    email
  );
};

//#endregion

//#region [Date Formatting Helpers]

/**
 * Format a date-like value to DD-MMM-YY (e.g., 31-Jan-26).
 * Accepts Date, ISO string, or timestamp; returns the original value if parsing fails.
 */
export const formatDateDDMMMYY = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;

  const day = String(d.getDate()).padStart(2, '0');
  const monthShort = d.toLocaleString('en-GB', { month: 'short' });
  const year = String(d.getFullYear()).slice(-2);

  return `${day}-${monthShort}-${year}`;
};

/**
 * Format a date-like value to DD-MMM-YY (e.g., 31-Jan-26).
 * Accepts Date, ISO string, or timestamp; returns the original value if parsing fails.
 */
export const formatDateDDMMMYYSingleDigitDate = (value) => {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const zonedDate = toZonedTime(date, 'Asia/Kolkata');

  return format(zonedDate, 'd-MMM-yy', { timeZone: 'Asia/Kolkata' });
};

/**
 * Format a date/time value to YYYY-MM-DD HH:mm:ss (e.g. 2026-02-23 21:56:25) in Asia/Kolkata.
 * Accepts Date, ISO string, or timestamp; returns the original value if parsing fails.
 */
export const formatDateTimeYYYYMMDDHHmmss = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const zonedDate = toZonedTime(date, 'Asia/Kolkata');
  return format(zonedDate, 'yyyy-MM-dd HH:mm:ss', { timeZone: 'Asia/Kolkata' });
};

/**
 * Convert value to string safely for export. If conversion fails or is unsafe, return value as-is.
 * @param {*} value - Any value (string, number, BigInt, etc.)
 * @returns {string|null|undefined} String representation, or null/undefined as-is, or value if String() throws
 */
export const toSafeString = (value) => {
  if (value == null) return value;
  if (typeof value === 'string') return value;
  try {
    return String(value);
  } catch {
    return value;
  }
};

/**
 * Common helper to format date/time using Indian-style formats via dayjs.
 * - If time component is present: DD/MM/YYYY hh:mm:ss
 * - If date only: DD/MM/YYYY
 */
export const formatDateOrDateTimeIndian = (value) => {
  if (!value) return null;
  const d = dayjs(value);
  if (!d.isValid()) return value;
  const hasTime = d.hour() !== 0 || d.minute() !== 0 || d.second() !== 0 || d.millisecond() !== 0;
  return hasTime ? d.format('DD/MM/YYYY hh:mm:ss') : d.format('DD/MM/YYYY');
};

//#endregion

export const groupKpisByRole = async (kpiRows = []) => {
  return kpiRows?.reduce((acc, row) => {
    const role = row?.role;

    if (!role) return acc;

    if (!acc[role]) {
      acc[role] = [];
    }

    acc[role].push(row);

    return acc;
  }, {});
};

export const ROLE_WISE_ROW_EXCLUDE_KEYS = {
  RSM: new Set([
    'tm_position_id',
    'tm_position_name',
    'tm_id',
    'tm_name',
    'tm_hq_id',
    'tm_hq_name',
    'asm_position_id',
    'asm_position_name',
    'asm_id',
    'asm_name',
    'state',
  ]),
  ASM: new Set([
    'tm_position_id',
    'tm_position_name',
    'tm_id',
    'tm_name',
    'tm_hq_id',
    'tm_hq_name',
    'state',
    'rsm_category',
  ]),
  PSR: new Set(['rsm_category']),
};

//#region [File Name Helper]

/**
 * Generate Astra report filename with timestamp and unique nanoid
 * Format: astra_report_DD_MM_YYYY_HH_mm_ZZ_<nanoid>.xlsx (or .csv when extension is passed)
 * The nanoid (5 characters) ensures uniqueness even when multiple requests come at the same time
 * @param {string} [prefix='Astra_Report']
 * @param {dayjs.Dayjs} [date]
 * @param {string} [extension='.xlsx'] - e.g. '.xlsx' or '.csv'
 */
export const generateAstraReportFileName = (
  prefix = 'Astra_Report',
  date = dayjs(),
  extension = '.xlsx'
) => {
  const timestamp = date.format('DD_MM_YYYY_HH_mm_ss_ZZ').replace('+', '');
  const uniqueId = nanoid(5);
  const ext = extension?.startsWith('.') ? extension : `.${extension}`;
  return `${prefix}_${timestamp}_${uniqueId}${ext}`;
};

//#endregion [File Name Helper]

//#region [Report Key Helper]

export const formatMonthFilterName = (value) => {
  if (!value || typeof value !== 'string') return '';

  return value
    .trim()
    .replace(/_+/g, '_')
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
};

//#endregion [Report Key Helper]
