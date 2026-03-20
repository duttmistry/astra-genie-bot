/**
 * Astra Report service
 * Handles astra report data operations
 */
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import {
  BUILD_TIME_KEY_MONTH_FILTER,
  distinctValues,
  distinctValuesByCompositeKey,
  emailWhere,
  isMonthFilterActive,
  normalizeEmail,
} from '../../../utils/astra-report.util.js';
import { getPCHierarchyField } from '../../../utils/pc-hierarchy.util.js';
import { Op } from 'sequelize';
import { env } from '../../../config/env.js';
import { getExcludedDivisionCodes } from '../../materialized-view/utils/astra-report-excluded-divisions.util.js';
import { buildDivisionExclusionSql } from '../../materialized-view/services/mv-astra-report.service.js';

//#region [GBQ Position Codes Fetch]
/**
 * Get Admin position codes from all hierarchy levels
 * Returns null if user is not an admin (does not throw error)
 * Only throws error on actual database/system errors
 */
export const getAdminPositionFromEmail = async (email) => {
  try {
    /* ------------------------------------------------------------------ */
    /* 1️⃣ Normalize email & check admin                                  */
    /* ------------------------------------------------------------------ */

    const normalizedEmail = normalizeEmail(email);

    // Case-insensitive lookup: compare LOWER(TRIM(email)) with normalizedEmail
    const adminUser = await db.AdminUsers.findOne({
      where: {
        [Op.and]: [emailWhere('email', normalizedEmail), { status: true }],
      },
      raw: true,
    });

    // Return null if user is not an admin (not an error condition)
    if (!adminUser || adminUser.status !== true) {
      logger.info('User is not an admin', {
        email: normalizedEmail,
        message: 'User not found in admin users table or status is inactive',
      });
      return null;
    }

    // User is admin
    logger.info('Admin user found', {
      email: normalizedEmail,
      role: 'ADMIN',
    });
    return { role: 'ADMIN' };
  } catch (error) {
    // Only throw on actual errors (DB connection, etc.)
    logger.error('Error getting admin position codes', {
      email,
      error: error.message,
      stack: error.stack,
    });
    logger.info('Database error occurred while checking admin status', {
      email,
      errorType: 'DATABASE_ERROR',
      message: 'Unable to verify admin status due to database connection issue',
    });
    throw new Error(
      'Database connection error while checking admin status. Please try again later.'
    );
  }
};

/**
 * Get hierarchy position codes from email, optionally scoped by month (time_key in pc_hierarchy).
 * @param {string} email - User email
 * @param {string|null} [monthFilter] - Optional month filter (e.g. current_month, last_month, rolling_quarter). When provided, hierarchy is filtered by time_key.
 * @returns {Promise<Object>} { role, tmPositionCodes?, asmPositionCodes?, ... }
 */
export const getPositionFromEmail = async (email, monthFilter = null) => {
  try {
    const normalizedEmail = normalizeEmail(email);
    const applyTimeKey = isMonthFilterActive(monthFilter);
    const timeKeyWhere = applyTimeKey ? BUILD_TIME_KEY_MONTH_FILTER(monthFilter) : {};
    const userWhere = {
      [Op.and]: [
        {
          [Op.or]: [
            emailWhere('PSR_EMAIL_ID', normalizedEmail),
            emailWhere('ASM_EMAIL_ID', normalizedEmail),
            emailWhere('RSM_EMAIL_ID', normalizedEmail),
            emailWhere('SM_EMAIL_ID', normalizedEmail),
            emailWhere('NSM_EMAIL_ID', normalizedEmail),
            emailWhere('DH_EMAIL_ID', normalizedEmail),
            emailWhere('VH_EMAIL_ID', normalizedEmail),
            emailWhere('IH_EMAIL_ID', normalizedEmail),
          ],
        },
        ...(Object.keys(timeKeyWhere).length > 0 ? [timeKeyWhere] : []),
      ],
    };

    /* ------------------------------------------------------------------ */
    /* 1️⃣ Fetch user row (SINGLE QUERY)                                   */
    /* ------------------------------------------------------------------ */

    const userDetail = await db.PCHierarchy.findOne({
      where: userWhere,
      raw: true,
    });

    if (!userDetail) {
      logger.info('User not found in hierarchy', {
        email: normalizedEmail,
        errorType: 'USER_NOT_FOUND',
        message: 'The provided email address is not registered in the system hierarchy',
      });
      throw new Error(`User with email '${email}' is not found in the system hierarchy.`);
    }

    /* ------------------------------------------------------------------ */
    /* 2️⃣ Detect role                                                     */
    /* ------------------------------------------------------------------ */

    const roleMap = [
      ['PSR', 'psr_email_id'],
      ['ASM', 'asm_email_id'],
      ['RSM', 'rsm_email_id'],
      ['SM', 'sm_email_id'],
      ['NSM', 'nsm_email_id'],
      ['DH', 'dh_email_id'],
      ['VH', 'vh_email_id'],
      ['IH', 'ih_email_id'],
    ];

    const roleEntry = roleMap.find(([, col]) => userDetail[col]?.toLowerCase() === normalizedEmail);

    if (!roleEntry) {
      logger.info('User role could not be identified', {
        email: normalizedEmail,
        errorType: 'ROLE_NOT_IDENTIFIED',
        message: 'User found in hierarchy but role could not be determined',
      });
      throw new Error(
        `Unable to identify the role for user '${email}'. Please contact your administrator to verify your account configuration.`
      );
    }

    const role = roleEntry[0];

    logger.info('User role and hierarchy retrieved successfully', {
      email: normalizedEmail,
      role,
    });

    /* ------------------------------------------------------------------ */
    /* 3️⃣ Fetch hierarchy data (ONE QUERY PER ROLE)                       */
    /* Hierarchy: IH => VH => DH => NSM => SM => RSM => ASM => TM          */
    /* ------------------------------------------------------------------ */

    const scopeWhere = {
      PSR: { emp_position_code: userDetail.emp_position_code },
      ASM: { asm_alignment_id: userDetail.asm_alignment_id },
      RSM: { rsm_alignment_id: userDetail.rsm_alignment_id },
      SM: { sm_alignment_id: userDetail.sm_alignment_id },
      NSM: { nsm_alignment_id: userDetail.nsm_alignment_id },
      DH: { dh_alignment_id: userDetail.dh_alignment_id },
      VH: { vh_alignment_id: userDetail.vh_alignment_id },
      IH: { ih_alignment_id: userDetail.ih_alignment_id },
    };

    const hierarchyWhere =
      applyTimeKey && Object.keys(timeKeyWhere).length > 0
        ? { [Op.and]: [scopeWhere[role], timeKeyWhere] }
        : scopeWhere[role];

    const hierarchyAttrList = [
      'emp_position_code',
      'employee_cd',
      'asm_alignment_id',
      'asm_emp_code',
      'rsm_alignment_id',
      'rsm_emp_code',
      'sm_alignment_id',
      'sm_emp_code',
      'nsm_alignment_id',
      'nsm_emp_code',
      'dh_alignment_id',
      'dh_emp_code',
      'vh_alignment_id',
      'vh_emp_code',
      'ih_alignment_id',
      'ih_emp_code',
    ];
    const hierarchyAttributes = hierarchyAttrList.map((attr) => [
      db.sequelize.col(getPCHierarchyField(attr)),
      attr,
    ]);
    const hierarchyRows = await db.PCHierarchy.findAll({
      where: hierarchyWhere,
      attributes: hierarchyAttributes,
      raw: true,
    });

    /* ------------------------------------------------------------------ */
    /* 4️⃣ Build response (distinct by alignment_id + emp_code per level)   */
    /* ------------------------------------------------------------------ */

    const response = { role };

    if (['PSR', 'ASM', 'RSM', 'SM', 'NSM', 'DH', 'VH', 'IH'].includes(role)) {
      response.tmPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'emp_position_code',
        'employee_cd'
      );
    }
    if (['PSR', 'ASM', 'RSM', 'SM', 'NSM', 'DH', 'VH', 'IH'].includes(role)) {
      response.asmPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'asm_alignment_id',
        'asm_emp_code'
      );
    }
    if (['PSR', 'ASM', 'RSM', 'SM', 'NSM', 'DH', 'VH', 'IH'].includes(role)) {
      response.rsmPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'rsm_alignment_id',
        'rsm_emp_code'
      );
    }
    if (['SM', 'NSM', 'DH', 'VH', 'IH'].includes(role)) {
      response.smPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'sm_alignment_id',
        'sm_emp_code'
      );
    }
    if (['NSM', 'DH', 'VH', 'IH'].includes(role)) {
      response.nsmPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'nsm_alignment_id',
        'nsm_emp_code'
      );
    }
    if (['DH', 'VH', 'IH'].includes(role)) {
      response.dhPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'dh_alignment_id',
        'dh_emp_code'
      );
    }
    if (['VH', 'IH'].includes(role)) {
      response.vhPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'vh_alignment_id',
        'vh_emp_code'
      );
    }
    if (['IH'].includes(role)) {
      response.ihPositionCodes = distinctValuesByCompositeKey(
        hierarchyRows,
        'ih_alignment_id',
        'ih_emp_code'
      );
    }

    return response;
  } catch (error) {
    // If it's already a user-friendly error, just log and rethrow
    if (error.message.includes('not found') || error.message.includes('Unable to identify')) {
      logger.error('Error getting position codes - user error', {
        email,
        error: error.message,
        errorType: 'USER_ERROR',
      });
      throw error;
    }

    // Database or system errors
    logger.error('Error getting position codes - system error', {
      email,
      error: error.message,
      stack: error.stack,
      errorType: 'SYSTEM_ERROR',
    });
    logger.info('Database error occurred while fetching user hierarchy', {
      email,
      errorType: 'DATABASE_ERROR',
      message: 'Unable to retrieve user hierarchy due to database connection issue',
    });
    throw new Error(
      'Database connection error while retrieving user information. Please try again later.'
    );
  }
};

/**
 * Get hierarchy context for building filter options (role + where clause for subtree).
 * Optionally scoped by month (time_key in pc_hierarchy).
 * @param {string} email - User email
 * @param {string} [knownRole] - Optional role if already resolved (e.g. ADMIN)
 * @param {string|null} [monthFilter] - Optional month filter (e.g. current_month, last_month, rolling_quarter). When provided, hierarchy is filtered by time_key.
 * @returns {Promise<{ role: string, whereClause: Object }>} For ADMIN/NSM/DH returns empty whereClause; for PSR/ASM/RSM/SM returns scoped where (includes time_key when monthFilter set)
 */
export const getHierarchyContextForFilters = async (
  email,
  knownRole = null,
  monthFilter = null
) => {
  const applyTimeKey = isMonthFilterActive(monthFilter);
  const timeKeyWhere = applyTimeKey ? BUILD_TIME_KEY_MONTH_FILTER(monthFilter) : {};

  if (knownRole === 'ADMIN') {
    return { role: 'ADMIN', whereClause: applyTimeKey ? timeKeyWhere : {} };
  }

  const normalizedEmail = normalizeEmail(email);

  const userWhere = {
    [Op.and]: [
      {
        [Op.or]: [
          emailWhere('PSR_EMAIL_ID', normalizedEmail),
          emailWhere('ASM_EMAIL_ID', normalizedEmail),
          emailWhere('RSM_EMAIL_ID', normalizedEmail),
          emailWhere('SM_EMAIL_ID', normalizedEmail),
          emailWhere('NSM_EMAIL_ID', normalizedEmail),
          emailWhere('DH_EMAIL_ID', normalizedEmail),
          emailWhere('VH_EMAIL_ID', normalizedEmail),
          emailWhere('IH_EMAIL_ID', normalizedEmail),
        ],
      },
      ...(Object.keys(timeKeyWhere).length > 0 ? [timeKeyWhere] : []),
    ],
  };

  const userDetail = await db.PCHierarchy.findOne({
    where: userWhere,
    raw: true,
  });

  if (!userDetail) {
    throw new Error(`User with email '${email}' is not found in the system hierarchy.`);
  }

  const roleMap = [
    ['PSR', 'psr_email_id'],
    ['ASM', 'asm_email_id'],
    ['RSM', 'rsm_email_id'],
    ['SM', 'sm_email_id'],
    ['NSM', 'nsm_email_id'],
    ['DH', 'dh_email_id'],
    ['VH', 'vh_email_id'],
    ['IH', 'ih_email_id'],
  ];

  const roleEntry = roleMap.find(([, col]) => userDetail[col]?.toLowerCase() === normalizedEmail);
  const role = roleEntry ? roleEntry[0] : null;

  if (!role) {
    throw new Error(
      `Unable to identify the role for user '${email}'. Please contact your administrator to verify your account configuration.`
    );
  }

  // IH/VH/DH/NSM/ADMIN see all (empty whereClause); PSR/ASM/RSM/SM see subtree (Hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM)
  const scopeWhereMap = {
    PSR: { emp_position_code: userDetail.emp_position_code },
    ASM: { asm_alignment_id: userDetail.asm_alignment_id },
    RSM: { rsm_alignment_id: userDetail.rsm_alignment_id },
    SM: { sm_alignment_id: userDetail.sm_alignment_id },
    NSM: {},
    DH: {},
    VH: {},
    IH: {},
  };

  let whereClause = scopeWhereMap[role] ?? {};
  if (applyTimeKey && Object.keys(timeKeyWhere).length > 0) {
    whereClause =
      Object.keys(whereClause).length > 0
        ? { [Op.and]: [whereClause, timeKeyWhere] }
        : timeKeyWhere;
  }
  return { role, whereClause };
};

/**
 * Get role and PCHierarchy whereClause for filter options (single call, no duplicate logic).
 * ADMIN: whereClause = {} (all data). Others: whereClause scoped to user's subtree and optionally by time_key when monthFilter is provided.
 * @param {string} email - User email
 * @param {string|null} [monthFilter] - Optional month filter (e.g. current_month, last_month, rolling_quarter). When provided, hierarchy is filtered by time_key.
 * @returns {Promise<{ role: string, whereClause: Object }>}
 */
export const getRoleAndScopeForFilters = async (email, monthFilter = null) => {
  const adminResult = await getAdminPositionFromEmail(email);
  if (adminResult?.role) {
    const applyTimeKey = isMonthFilterActive(monthFilter);
    const whereClause = applyTimeKey ? BUILD_TIME_KEY_MONTH_FILTER(monthFilter) : {};
    return { role: adminResult.role, whereClause };
  }
  return getHierarchyContextForFilters(email, null, monthFilter);
};
//#endregion [GBQ Position Codes Fetch]

//#region [Get Astra reports using Materialized Views (RAW ORM)]

/** PCHierarchy column per level (alignment/position id column). Used for reverse resolution. */
const PULSE_LEVEL_COLUMN = {
  tm: 'emp_position_code',
  asm: 'asm_alignment_id',
  rsm: 'rsm_alignment_id',
  sm: 'sm_alignment_id',
  nsm: 'nsm_alignment_id',
  dh: 'dh_alignment_id',
  vh: 'vh_alignment_id',
  ih: 'ih_alignment_id',
};

/** PCHierarchy columns that are VARCHAR; IN clause values must be strings to avoid "character varying = integer". */
const PULSE_LEVEL_STRING_COLUMNS = new Set([
  'emp_position_code',
  'asm_alignment_id',
  'rsm_alignment_id',
  'sm_alignment_id',
  'nsm_alignment_id',
  'dh_alignment_id',
  'vh_alignment_id',
  'ih_alignment_id',
]);

/** Normalize filter array for pc_hierarchy IN clause (integer and string columns). */
const normalizeFilterIds = (arr) => {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const v of arr) {
    if (v == null || v === '') continue;
    const num = typeof v === 'number' ? v : Number(v);
    if (Number.isFinite(num)) out.push(num);
    else {
      const s = String(v).trim();
      if (s) out.push(s);
    }
  }
  return out;
};

/**
 * Resolve reverse hierarchy from request filters: given a filter at one level (e.g. TM, ASM, RSM),
 * look up pc_hierarchy (with time_key when monthFilter set) and get the respective parent/child
 * levels so RSM MV, ASM MV, TM MV get the correct scope. IH->VH->DH->NSM->SM->RSM->ASM->TM.
 * - TM filter: get rows by emp_position_code, derive ASM/RSM (and above) from those rows.
 * - ASM filter: get rows by asm_alignment_id, derive TM (children) and RSM (parent) from those rows.
 * - RSM filter: get rows by rsm_alignment_id, derive ASM/TM (children) from those rows.
 * @param {Object} requestFilters - { tm, asm, rsm, sm, nsm, dh, vh, ih } arrays
 * @param {string|null} monthFilter - Optional; applied as time_key on pc_hierarchy
 * @returns {Promise<Object|null>} { tmPositionCodes, asmPositionCodes, ... } or null if no hierarchy filter
 */
const getReverseHierarchyFromPulse = async (requestFilters = {}, monthFilter = null) => {
  const reqTm = normalizeFilterIds(requestFilters.tm);
  const reqAsm = normalizeFilterIds(requestFilters.asm);
  const reqRsm = normalizeFilterIds(requestFilters.rsm);
  const reqSm = normalizeFilterIds(requestFilters.sm);
  const reqNsm = normalizeFilterIds(requestFilters.nsm);
  const reqDh = normalizeFilterIds(requestFilters.dh);
  const reqVh = normalizeFilterIds(requestFilters.vh);
  const reqIh = normalizeFilterIds(requestFilters.ih);

  const levelsWithFilter = [
    { key: 'tm', arr: reqTm },
    { key: 'asm', arr: reqAsm },
    { key: 'rsm', arr: reqRsm },
    { key: 'sm', arr: reqSm },
    { key: 'nsm', arr: reqNsm },
    { key: 'dh', arr: reqDh },
    { key: 'vh', arr: reqVh },
    { key: 'ih', arr: reqIh },
  ].filter(({ arr }) => arr.length > 0);

  if (levelsWithFilter.length === 0) return null;

  const lowest = levelsWithFilter[0];
  const col = PULSE_LEVEL_COLUMN[lowest.key];
  const inValues = PULSE_LEVEL_STRING_COLUMNS.has(col)
    ? lowest.arr.map((v) => String(v))
    : lowest.arr;
  const timeKeyWhere = isMonthFilterActive(monthFilter)
    ? BUILD_TIME_KEY_MONTH_FILTER(monthFilter)
    : {};
  const where = {
    [Op.and]: [
      { [col]: { [Op.in]: inValues } },
      ...(Object.keys(timeKeyWhere).length > 0 ? [timeKeyWhere] : []),
    ],
  };

  const pulseAttrList = [
    'emp_position_code',
    'asm_alignment_id',
    'rsm_alignment_id',
    'sm_alignment_id',
    'nsm_alignment_id',
    'dh_alignment_id',
    'vh_alignment_id',
    'ih_alignment_id',
  ];
  const attributes = pulseAttrList.map((attr) => [
    db.sequelize.col(getPCHierarchyField(attr)),
    attr,
  ]);

  const rows = await db.PCHierarchy.findAll({
    where,
    attributes,
    raw: true,
  });

  if (!rows || rows.length === 0) {
    return {
      tmPositionCodes: [],
      asmPositionCodes: [],
      rsmPositionCodes: [],
      smPositionCodes: [],
      nsmPositionCodes: [],
      dhPositionCodes: [],
      vhPositionCodes: [],
      ihPositionCodes: [],
    };
  }

  const result = {
    tmPositionCodes: distinctValues(rows, 'emp_position_code'),
    asmPositionCodes: distinctValues(rows, 'asm_alignment_id'),
    rsmPositionCodes: distinctValues(rows, 'rsm_alignment_id'),
    smPositionCodes: distinctValues(rows, 'sm_alignment_id'),
    nsmPositionCodes: distinctValues(rows, 'nsm_alignment_id'),
    dhPositionCodes: distinctValues(rows, 'dh_alignment_id'),
    vhPositionCodes: distinctValues(rows, 'vh_alignment_id'),
    ihPositionCodes: distinctValues(rows, 'ih_alignment_id'),
  };

  if (lowest.key === 'tm') {
    result.tmPositionCodes = reqTm;
  } else if (lowest.key === 'asm') {
    result.asmPositionCodes = reqAsm;
  } else if (lowest.key === 'rsm') {
    result.rsmPositionCodes = reqRsm;
  } else if (lowest.key === 'sm') {
    result.smPositionCodes = reqSm;
  } else if (lowest.key === 'nsm') {
    result.nsmPositionCodes = reqNsm;
  } else if (lowest.key === 'dh') {
    result.dhPositionCodes = reqDh;
  } else if (lowest.key === 'vh') {
    result.vhPositionCodes = reqVh;
  } else if (lowest.key === 'ih') {
    result.ihPositionCodes = reqIh;
  }

  return result;
};

/**
 * Build position filters for Astra MVs from month, role, user hierarchy, request filters and optional reverse hierarchy.
 * When reverseScope is set (user applied tm/asm/rsm filter), use reverse-derived levels so all three MVs get correct
 * tm_position_id, rsm_position_id, asm_position_id. Otherwise use request filters intersected with user hierarchy.
 * @param {string|null} monthFilter - Month filter key
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy scope (tmPositionCodes, asmPositionCodes, ...)
 * @param {Object} requestFilters - Request filters: tm, asm, rsm, sm, division, cluster (arrays)
 * @param {Object|null} reverseScope - From getReverseHierarchyFromPulse when any hierarchy filter applied; null otherwise
 * @returns {{ positionFilters: Object, isAdmin: boolean }}
 */
const buildAstraPositionFilters = (
  monthFilter,
  role,
  hierarchy,
  requestFilters = {},
  reverseScope = null
) => {
  let baseFilters = {};

  /* -----------------------------------------
     TIME FILTER (time_key on MV / report data – month-wise)
  ----------------------------------------- */
  if (isMonthFilterActive(monthFilter)) {
    const timeKeyWhere = BUILD_TIME_KEY_MONTH_FILTER(monthFilter);
    baseFilters = { ...baseFilters, ...timeKeyWhere };
  }

  /* -----------------------------------------
     HIERARCHY FILTER: when reverseScope is set (filter applied), use reverse-derived levels
     intersected with user hierarchy for non-ADMIN. Otherwise use request filters directly.
     Ensures mv_tm uses tm_position_id, mv_rsm uses rsm_position_id, mv_asm uses asm_position_id.
  ----------------------------------------- */
  const isAdmin = role?.toUpperCase() === 'ADMIN';
  const reqVh = Array.isArray(requestFilters.vh) ? requestFilters.vh : [];
  const reqDh = Array.isArray(requestFilters.dh) ? requestFilters.dh : [];
  const reqNsm = Array.isArray(requestFilters.nsm) ? requestFilters.nsm : [];
  const reqSm = Array.isArray(requestFilters.sm) ? requestFilters.sm : [];
  const reqRsm = Array.isArray(requestFilters.rsm) ? requestFilters.rsm : [];
  const reqAsm = Array.isArray(requestFilters.asm) ? requestFilters.asm : [];
  const reqTm = Array.isArray(requestFilters.tm) ? requestFilters.tm : [];
  const reqDivision = Array.isArray(requestFilters.division) ? requestFilters.division : [];
  const reqCluster = Array.isArray(requestFilters.cluster)
    ? requestFilters.cluster?.map((cluster) => cluster.toUpperCase())
    : [];

  const useReverse = reverseScope != null;

  const effectiveVh = useReverse
    ? isAdmin
      ? (reverseScope.vhPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.vhPositionCodes ?? [], hierarchy?.vhPositionCodes)
    : reqVh.length > 0
      ? isAdmin
        ? reqVh
        : intersectionPositionIds(reqVh, hierarchy?.vhPositionCodes)
      : hierarchy?.vhPositionCodes;
  const effectiveDh = useReverse
    ? isAdmin
      ? (reverseScope.dhPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.dhPositionCodes ?? [], hierarchy?.dhPositionCodes)
    : reqDh.length > 0
      ? isAdmin
        ? reqDh
        : intersectionPositionIds(reqDh, hierarchy?.dhPositionCodes)
      : hierarchy?.dhPositionCodes;
  const effectiveNsm = useReverse
    ? isAdmin
      ? (reverseScope.nsmPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.nsmPositionCodes ?? [], hierarchy?.nsmPositionCodes)
    : reqNsm.length > 0
      ? isAdmin
        ? reqNsm
        : intersectionPositionIds(reqNsm, hierarchy?.nsmPositionCodes)
      : hierarchy?.nsmPositionCodes;
  const effectiveSm = useReverse
    ? isAdmin
      ? (reverseScope.smPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.smPositionCodes ?? [], hierarchy?.smPositionCodes)
    : reqSm.length > 0
      ? isAdmin
        ? reqSm
        : intersectionPositionIds(reqSm, hierarchy?.smPositionCodes)
      : hierarchy?.smPositionCodes;
  const effectiveRsm = useReverse
    ? isAdmin
      ? (reverseScope.rsmPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.rsmPositionCodes ?? [], hierarchy?.rsmPositionCodes)
    : reqRsm.length > 0
      ? isAdmin
        ? reqRsm
        : intersectionPositionIds(reqRsm, hierarchy?.rsmPositionCodes)
      : hierarchy?.rsmPositionCodes;
  const effectiveAsm = useReverse
    ? isAdmin
      ? (reverseScope.asmPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.asmPositionCodes ?? [], hierarchy?.asmPositionCodes)
    : reqAsm.length > 0
      ? isAdmin
        ? reqAsm
        : intersectionPositionIds(reqAsm, hierarchy?.asmPositionCodes)
      : hierarchy?.asmPositionCodes;
  const effectiveTm = useReverse
    ? isAdmin
      ? (reverseScope.tmPositionCodes ?? [])
      : intersectionPositionIds(reverseScope.tmPositionCodes ?? [], hierarchy?.tmPositionCodes)
    : reqTm.length > 0
      ? isAdmin
        ? reqTm
        : intersectionPositionIds(reqTm, hierarchy?.tmPositionCodes)
      : hierarchy?.tmPositionCodes;

  // Per-level position filters (each MV has hierarchy columns); empty array yields 0 rows in buildWhereClause
  const vhFilter =
    effectiveVh !== undefined && effectiveVh !== null && Array.isArray(effectiveVh)
      ? { vh_position_id: effectiveVh }
      : {};
  const dhFilter =
    effectiveDh !== undefined && effectiveDh !== null && Array.isArray(effectiveDh)
      ? { dh_position_id: effectiveDh }
      : {};
  const nsmFilter =
    effectiveNsm !== undefined && effectiveNsm !== null && Array.isArray(effectiveNsm)
      ? { nsm_position_id: effectiveNsm }
      : {};
  const smFilter =
    effectiveSm !== undefined && effectiveSm !== null && Array.isArray(effectiveSm)
      ? { sm_position_id: effectiveSm }
      : {};
  const rsmFilter =
    effectiveRsm !== undefined && effectiveRsm !== null && Array.isArray(effectiveRsm)
      ? { rsm_position_id: effectiveRsm }
      : {};
  const asmFilter =
    effectiveAsm !== undefined && effectiveAsm !== null && Array.isArray(effectiveAsm)
      ? { asm_position_id: effectiveAsm }
      : {};
  const tmFilter =
    effectiveTm !== undefined && effectiveTm !== null && Array.isArray(effectiveTm)
      ? { tm_position_id: effectiveTm }
      : {};

  // Division filter: match division_code OR division_name (case-insensitive). Empty = All
  const divisionFilter = reqDivision.length > 0 ? { __division_code_or_name: reqDivision } : {};

  // Cluster filter: column vertical. Empty = All; non-empty = IN (values)
  const clusterFilter = reqCluster.length > 0 ? { vertical: reqCluster } : {};

  // Merge all position filters (vh, dh, nsm, sm, rsm, asm, tm, division, cluster) with role scope
  const positionFilters = {
    ...baseFilters,
    ...vhFilter,
    ...dhFilter,
    ...nsmFilter,
    ...smFilter,
    ...rsmFilter,
    ...asmFilter,
    ...tmFilter,
    ...divisionFilter,
    ...clusterFilter,
  };

  return { positionFilters, isAdmin };
};

/** ADMIN and SM get all three sheets (RSM, ASM, TM) with full hierarchy filters, like IH/VH/DH/NSM. */
const FULL_HIERARCHY_ROLES = ['ADMIN', 'IH', 'VH', 'DH', 'NSM', 'SM'];

/**
 * Role + MV-specific hierarchy filter mapping.
 * Full hierarchy roles: all position filters applied to every MV so all three sheets get respective RSM/ASM/TM data.
 * Restricted roles (RSM, ASM, PSR): only the listed column per MV.
 */
const ROLE_MV_HIERARCHY_FILTER_MAP = {
  mv_rsm_astra_report: {
    fullRoles: FULL_HIERARCHY_ROLES,
    restrictedColumn: 'rsm_position_id',
  },
  mv_asm_astra_report: {
    fullRoles: FULL_HIERARCHY_ROLES,
    restrictedColumn: 'asm_position_id',
  },
  mv_tm_astra_report: {
    fullRoles: FULL_HIERARCHY_ROLES,
    restrictedColumn: 'tm_position_id',
  },
};

const HIERARCHY_POSITION_KEYS = [
  'vh_position_id',
  'dh_position_id',
  'nsm_position_id',
  'sm_position_id',
  'rsm_position_id',
  'asm_position_id',
  'tm_position_id',
];

/** MV config: table name -> result key in response rows */
const ASTRA_MV_CONFIG = [
  { mvName: 'mv_rsm_astra_report', resultKey: 'rsmData' },
  { mvName: 'mv_asm_astra_report', resultKey: 'ASMData' },
  { mvName: 'mv_tm_astra_report', resultKey: 'TMData' },
];

/**
 * Get MVs to fetch for a given role (sheet visibility only).
 * PSR: PSR sheet only (TMData). ASM: ASM + PSR (ASMData, TMData). RSM: RSM + ASM + PSR. SM/ADMIN/IH/DH/NSM/VH: RSM + ASM + PSR.
 * @param {string} role - User role
 * @returns {Array<{ mvName: string, resultKey: string }>}
 */
const getMVsForRole = (role) => {
  const roleUpper = role?.toUpperCase();
  if (roleUpper === 'PSR' || roleUpper === 'TM') {
    return [{ mvName: 'mv_tm_astra_report', resultKey: 'TMData' }];
  }
  if (roleUpper === 'ASM') {
    return [
      { mvName: 'mv_asm_astra_report', resultKey: 'ASMData' },
      { mvName: 'mv_tm_astra_report', resultKey: 'TMData' },
    ];
  }
  // RSM, SM, ADMIN, IH, VH, DH, NSM: all three sheets (RSM, ASM, PSR)
  return ASTRA_MV_CONFIG;
};

/**
 * Build MV-specific filters for fetchMVData.
 * Every MV uses only its hierarchy column: mv_tm → tm_position_id, mv_rsm → rsm_position_id, mv_asm → asm_position_id.
 * Base filters (time_key, division, cluster) are included for all. All roles get the same structure.
 * @param {string} mvName - MV table name (e.g. mv_rsm_astra_report)
 * @param {string} role - User role
 * @param {Object} positionFilters - Full position filters from buildAstraPositionFilters
 * @returns {Object} Filters to pass to fetchMVData (and thus to buildWhereClause)
 */
const buildFiltersForMV = (mvName, _role, positionFilters) => {
  const config = ROLE_MV_HIERARCHY_FILTER_MAP[mvName];
  const baseFilters = {};
  const restrictedFilter = {};
  for (const [key, value] of Object.entries(positionFilters)) {
    if (value === undefined || value === null) continue;
    if (HIERARCHY_POSITION_KEYS.includes(key) && config && key === config.restrictedColumn) {
      restrictedFilter[key] = value;
    } else if (!HIERARCHY_POSITION_KEYS.includes(key)) {
      baseFilters[key] = value;
    }
  }
  return { ...baseFilters, ...restrictedFilter };
};

/**
 * Get Astra reports using Materialized Views (RAW ORM)
 * @param {string} email - User email
 * @param {string|null} monthFilter - Month filter key
 * @param {string} role - User role
 * @param {Object} hierarchy - User hierarchy (vhPositionCodes, dhPositionCodes, nsmPositionCodes, smPositionCodes, rsmPositionCodes, asmPositionCodes, tmPositionCodes)
 * @param {Object} [requestFilters={}] - Request filters: vh, dh, nsm, sm, rsm, asm, tm (arrays of position IDs), division, cluster (arrays of strings). Empty array = All; non-empty = filter (position IDs intersected with hierarchy for non-ADMIN).
 * @returns {Promise<{ data: Object }>}
 */
export const getAstraReportList = async (
  email,
  monthFilter,
  role,
  hierarchy,
  requestFilters = {}
) => {
  try {
    const reverseScope = await getReverseHierarchyFromPulse(requestFilters, monthFilter);
    const { positionFilters } = buildAstraPositionFilters(
      monthFilter,
      role,
      hierarchy,
      requestFilters,
      reverseScope
    );
    const mvs = getMVsForRole(role);
    const rows = {};

    await Promise.all(
      mvs.map(async ({ mvName, resultKey }) => {
        const filters = buildFiltersForMV(mvName, role, positionFilters);
        rows[resultKey] = await fetchMVData(db.sequelize, mvName, filters);
      })
    );

    return { data: rows };
  } catch (error) {
    logger.error('Get astra reports error:', error);
    throw error;
  }
};

/**
 * Get Astra report record count (using MV counts only)
 * @param {string} email
 * @param {string|null} monthFilter
 * @param {string} role
 * @param {Object} hierarchy
 * @param {Object} [requestFilters={}]
 * @returns {Promise<number>}
 */
export const getAstraReportRecordCount = async (
  email,
  monthFilter,
  role,
  hierarchy,
  requestFilters = {}
) => {
  try {
    const reverseScope = await getReverseHierarchyFromPulse(requestFilters, monthFilter);
    const { positionFilters } = buildAstraPositionFilters(
      monthFilter,
      role,
      hierarchy,
      requestFilters,
      reverseScope
    );
    const mvs = getMVsForRole(role);

    const counts = await Promise.all(
      mvs.map(({ mvName }) => {
        const filters = buildFiltersForMV(mvName, role, positionFilters);
        return fetchMVCount(db.sequelize, mvName, filters);
      })
    );

    return counts.reduce((sum, c) => sum + (c ?? 0), 0);
  } catch (error) {
    logger.error('Get astra report record count error:', {
      email,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

/**
 * Get distinct division codes and names from PC_HIERARCHY for a user by email.
 * Used when division filter is not applied so SFE keys are scoped to the user's hierarchy divisions.
 * @param {string} email - User email
 * @param {string|null} [monthFilter] - Optional month filter (time_key scope); when set, hierarchy rows are filtered by time_key
 * @returns {Promise<string[]>} Lowercase strings (division codes and names) for use in IN clause
 */
export const getDivisionsFromHierarchyByEmail = async (email, monthFilter = null) => {
  if (!email || typeof email !== 'string' || !email.trim()) return [];

  const normalizedEmail = normalizeEmail(email);
  const applyTimeKey = isMonthFilterActive(monthFilter);
  const timeKeyWhere = applyTimeKey ? BUILD_TIME_KEY_MONTH_FILTER(monthFilter) : {};

  const userWhere = {
    [Op.and]: [
      {
        [Op.or]: [
          emailWhere('PSR_EMAIL_ID', normalizedEmail),
          emailWhere('ASM_EMAIL_ID', normalizedEmail),
          emailWhere('RSM_EMAIL_ID', normalizedEmail),
          emailWhere('SM_EMAIL_ID', normalizedEmail),
          emailWhere('NSM_EMAIL_ID', normalizedEmail),
          emailWhere('DH_EMAIL_ID', normalizedEmail),
          emailWhere('VH_EMAIL_ID', normalizedEmail),
          emailWhere('IH_EMAIL_ID', normalizedEmail),
        ],
      },
      ...(Object.keys(timeKeyWhere).length > 0 ? [timeKeyWhere] : []),
    ],
  };

  const divisionAttrs = ['division_code', 'asm_division_code', 'rsm_division_code'];

  const rows = await db.PCHierarchy.findAll({
    where: userWhere,
    attributes: divisionAttrs,
    raw: true,
  });

  const set = new Set();
  for (const row of rows) {
    for (const key of divisionAttrs) {
      const v = row[key];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        set.add(String(v).trim().toLowerCase());
      }
    }
  }
  return Array.from(set);
};

/**
 * Get Astra SFE KPI keys from division KPI master, optionally filtered by time_key and division.
 * Division source: (1) explicit filters.division when provided, (2) when not provided, for ADMIN
 * consider all divisions (no division filter); for other roles derive divisions from PC_HIERARCHY by email.
 * @param {Object} [filters={}] - Optional: month (or MONTH), division (array), email, role (for hierarchy-derived divisions when division not applied)
 * @returns {Promise<{ data: Array }>}
 */
export const getAstraSfeKeys = async (filters = {}) => {
  try {
    const whereParts = ["current_flg = 'Y'"];
    const replacements = {};

    const excludedCodes = await getExcludedDivisionCodes();
    const divisionClause = buildDivisionExclusionSql(excludedCodes, 'division_code');

    const monthFilterValue = filters?.month || filters?.MONTH;
    if (isMonthFilterActive(monthFilterValue)) {
      const monthClause = BUILD_TIME_KEY_MONTH_FILTER(monthFilterValue);
      const between = monthClause?.time_key?.[Op.between];
      if (Array.isArray(between) && between.length === 2) {
        whereParts.push('time_key BETWEEN :time_key_start AND :time_key_end');
        replacements.time_key_start = between[0];
        replacements.time_key_end = between[1];
      }
    }

    let divisionValues = [];
    const explicitDivision = Array.isArray(filters?.division) ? filters.division : [];

    if (explicitDivision.length > 0) {
      divisionValues = explicitDivision
        .filter((v) => v !== undefined && v !== null)
        .map((v) => String(v).trim().toLowerCase())
        .filter((v) => v !== '');
    } else {
      const role = (filters?.role || '').toString().toUpperCase().trim();
      const email = filters?.email;

      if (role === 'ADMIN') {
        // Admin with no division filter: consider all divisions (do not add division WHERE)
        divisionValues = [];
      } else if (email) {
        divisionValues = await getDivisionsFromHierarchyByEmail(
          email,
          monthFilterValue || undefined
        );
      }
    }

    if (divisionValues.length > 0) {
      whereParts.push(
        `(LOWER(CAST(division_code AS TEXT)) IN (:division_vals_1) OR LOWER(CAST(division_name AS TEXT)) IN (:division_vals_2))`
      );
      replacements.division_vals_1 = divisionValues;
      replacements.division_vals_2 = divisionValues;
    }

    const whereSQL = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const query = `
      SELECT
        sfe_business_kpi,
        sfe_tech_kpi AS tech_kpi_name,
        kpi_category,
        kpi_category_order,
        kpi_order,
        UPPER(TRIM(COALESCE(role, ''))) AS role,
        kpi_format
      FROM gg_india_sfe.vw_astra_chrt_division_kpi_mstr_data
      ${whereSQL}${divisionClause}
      ORDER BY kpi_category_order, kpi_order
    `;

    const result = await db.sequelize.query(query, {
      type: db.Sequelize.QueryTypes.SELECT,
      replacements,
    });

    // Restrict to KPIs that exist in astra_report table with the same filters (time_key, division)
    const astraReportWhereParts = ['tech_kpi_name IS NOT NULL', "TRIM(tech_kpi_name) != ''"];
    if (replacements.time_key_start != null && replacements.time_key_end != null) {
      astraReportWhereParts.push('time_key BETWEEN :time_key_start AND :time_key_end');
    }
    if (divisionValues.length > 0) {
      astraReportWhereParts.push(
        `(LOWER(CAST(division_code AS TEXT)) IN (:division_vals_1) OR LOWER(CAST(division_name AS TEXT)) IN (:division_vals_2))`
      );
    }
    const astraReportWhereSQL =
      astraReportWhereParts.length > 0 ? `WHERE ${astraReportWhereParts.join(' AND ')}` : '';

    const allowedKpiRows = await db.sequelize.query(
      `SELECT DISTINCT tech_kpi_name FROM gg_india_sfe.astra_report_s3 ${astraReportWhereSQL}`,
      {
        type: db.Sequelize.QueryTypes.SELECT,
        replacements,
      }
    );

    const allowedKpiSet = new Set(
      allowedKpiRows
        .map((row) => row?.tech_kpi_name)
        .filter((v) => v != null && String(v).trim() !== '')
    );

    const filteredResult =
      allowedKpiSet.size > 0 ? result.filter((row) => allowedKpiSet.has(row?.tech_kpi_name)) : [];

    return { data: filteredResult };
  } catch (error) {
    logger.error('Get astra sfe keys error:', error);
    throw error;
  }
};
//#endregion

//#region [Helper Functions]
/** Normalize to number for comparison; return set of numbers. */
const toNumberSet = (arr) => {
  if (!Array.isArray(arr)) return new Set();
  const set = new Set();
  for (const x of arr) {
    const n = typeof x === 'number' && Number.isFinite(x) ? x : Number(x);
    if (Number.isFinite(n)) set.add(n);
  }
  return set;
};

/** Intersection of two arrays (position IDs); returns array of numbers. */
const intersectionPositionIds = (requestIds, hierarchyIds) => {
  const reqSet = toNumberSet(requestIds || []);
  const hierSet = toNumberSet(hierarchyIds || []);
  if (hierSet.size === 0) return Array.from(reqSet);
  return Array.from(reqSet).filter((id) => hierSet.has(id));
};

const buildWhereClause = (filters = {}) => {
  const conditions = [];
  const replacements = {};

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null) return;

    /* ----------------------------------
       HANDLE DIVISION: match division_code OR division_name (case-insensitive)
    ---------------------------------- */
    if (key === '__division_code_or_name' && Array.isArray(value)) {
      if (value.length === 0) {
        conditions.push('1 = 0');
        return;
      }
      const normalizedValues = value.map((v) => String(v).toLowerCase());
      conditions.push(
        `(LOWER(CAST("division_code" AS TEXT)) IN (:__division_vals_1) OR LOWER(CAST("division_name" AS TEXT)) IN (:__division_vals_2))`
      );
      replacements.__division_vals_1 = normalizedValues;
      replacements.__division_vals_2 = normalizedValues;
      return;
    }

    /* ----------------------------------
       HANDLE EMPTY ARRAY → no rows (e.g. filter with no allowed IDs)
    ---------------------------------- */
    if (Array.isArray(value) && value.length === 0) {
      conditions.push('1 = 0');
      return;
    }

    /* ----------------------------------
       HANDLE BETWEEN
    ---------------------------------- */
    if (typeof value === 'object' && value !== null && Object.getOwnPropertySymbols(value).length) {
      const symbol = Object.getOwnPropertySymbols(value)[0];

      if (symbol.description === 'between') {
        const [start, end] = value[symbol];

        conditions.push(`${key} BETWEEN :${key}_start AND :${key}_end`);

        replacements[`${key}_start`] = start;
        replacements[`${key}_end`] = end;
        return;
      }
    }

    /* ----------------------------------
       HANDLE ARRAY → IN (:key) — case-insensitive (LOWER on column and values)
    ---------------------------------- */
    if (Array.isArray(value)) {
      const normalizedValues = value.map((v) => String(v).toLowerCase());
      conditions.push(`LOWER(CAST("${key}" AS TEXT)) IN (:${key})`);
      replacements[key] = normalizedValues;
      return;
    }

    /* ----------------------------------
       HANDLE EQUAL — case-insensitive (compare lowercased column to lowercased value)
    ---------------------------------- */
    conditions.push(`LOWER(CAST("${key}" AS TEXT)) = :${key}`);
    replacements[key] =
      typeof value === 'string' ? value.toLowerCase() : String(value).toLowerCase();
  });

  return {
    whereSQL: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    replacements,
  };
};

const fetchMVCount = async (sequelize, mvName, filters = {}) => {
  const { whereSQL, replacements } = buildWhereClause(filters);
  const DB_SCHEMA = env.DB_SCHEMA || 'gg_india_sfe';

  const countQuery = `
    SELECT COUNT(*)::int AS count
    FROM ${DB_SCHEMA}.${mvName}
    ${whereSQL}
  `;

  try {
    const countResult = await sequelize.query(countQuery, {
      replacements,
      type: sequelize.QueryTypes.SELECT,
      raw: true,
    });
    const [{ count }] = countResult;
    return count ?? 0;
  } catch (error) {
    logger.error(`Error fetching MV count for ${mvName}`, {
      mvName,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

const fetchMVData = async (sequelize, mvName, filters = {}) => {
  const { whereSQL, replacements } = buildWhereClause(filters);
  const DB_SCHEMA = env.DB_SCHEMA || 'gg_india_sfe';

  const dataQuery = `
  SELECT *
  FROM ${DB_SCHEMA}.${mvName}
  ${whereSQL}
  `;

  // Log query for debugging (truncated to avoid huge logs)
  const queryPreview = dataQuery.length > 200 ? dataQuery.substring(0, 200) + '...' : dataQuery;
  logger.info('Executing data query', {
    mvName,
    query: queryPreview,
  });

  const countQuery = `
    SELECT COUNT(*)::int AS count
    FROM ${DB_SCHEMA}.${mvName}
    ${whereSQL}
  `;

  try {
    // Execute queries with explicit memory management
    const [rows, countResult] = await Promise.all([
      sequelize.query(dataQuery, {
        replacements,
        type: sequelize.QueryTypes.SELECT,
        // Use raw: true to reduce memory overhead
        raw: true,
      }),
      sequelize.query(countQuery, {
        replacements,
        type: sequelize.QueryTypes.SELECT,
        raw: true,
      }),
    ]);

    const [{ count }] = countResult;

    logger.info(`Query completed for ${mvName}`, {
      mvName,
      rowCount: rows?.length || 0,
      totalCount: count,
    });

    return { rows: rows || [], count: count || 0 };
  } catch (error) {
    logger.error(`Error fetching MV data for ${mvName}`, {
      mvName,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

// Helper function for building role-wise hierarchy (currently unused)
// eslint-disable-next-line no-unused-vars
const buildRoleWiseHierarchy = (rows = []) => {
  const result = {
    PSR: new Set(),
    ASM: new Set(),
    RSM: new Set(),
    SM: new Set(),
  };

  rows.forEach((row) => {
    if (row.emp_position_code) {
      result.PSR.add(row.emp_position_code);
    }

    if (row.asm_alignment_id) {
      result.ASM.add(row.asm_alignment_id);
    }

    if (row.rsm_alignment_id) {
      result.RSM.add(row.rsm_alignment_id);
    }

    if (row.sm_alignment_id) {
      result.SM.add(row.sm_alignment_id);
    }
  });

  // Convert Sets → Arrays
  return {
    PSR: Array.from(result.PSR),
    ASM: Array.from(result.ASM),
    RSM: Array.from(result.RSM),
    SM: Array.from(result.SM),
  };
};

//#endregion
