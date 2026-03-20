/**
 * Hierarchy filter options from pc_hierarchy, scoped by user email/role.
 * Reuses astra-report.service for role and scope resolution.
 */
import db from '../models/index.js';
import {
  getAdminPositionFromEmail,
  getHierarchyContextForFilters,
} from '../modules/reports/services/astra-report.service.js';
import { getPCHierarchyField } from './pc-hierarchy.util.js';
import logger from './logger.js';

const ALL_OPTION = {
  filter_option_key: 'all',
  filter_option_title: 'All',
  filter_option_title_2: null,
};

/** Role-wise hierarchy filters. Hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM */
const ROLE_HIERARCHY_FILTERS = {
  ADMIN: ['ih', 'vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  IH: ['ih', 'vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  VH: ['vh', 'dh', 'nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  DH: ['dh', 'nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  NSM: ['nsm', 'sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  SM: ['sm', 'asm', 'rsm', 'tm', 'division', 'cluster'],
  RSM: ['asm', 'rsm', 'tm', 'division', 'cluster'],
  ASM: ['tm', 'division', 'cluster'],
  PSR: [],
  TM: [],
};

/** Role-wise cluster column mapping in AstraReport table */
const ROLE_CLUSTER_FILTER_MAP = {
  ADMIN: null,
  IH: null,
  VH: null,
  DH: null,
  NSM: null,
  SM: 'sm_position_id',
  RSM: 'rsm_position_id',
  ASM: 'asm_position_id',
  PSR: 'psr_position_id',
  TM: 'psr_position_id',
};

/** Role to position ID column mapping in PCHierarchy table */
const ROLE_POSITION_ID_COLUMN = {
  IH: 'ih_alignment_id',
  VH: 'vh_alignment_id',
  DH: 'dh_alignment_id',
  NSM: 'nsm_alignment_id',
  SM: 'sm_alignment_id',
  RSM: 'rsm_alignment_id',
  ASM: 'asm_alignment_id',
  PSR: 'emp_position_code',
  TM: 'emp_position_code',
};

/**
 * Deduplicate by key and build options with filter_option_key, filter_option_title, and filter_option_title_2 (email).
 * @param {Array<Object>} rows - Raw PCHierarchy rows
 * @param {string} idKey - Column for filter_option_key (e.g. 'sm_alignment_id')
 * @param {string} nameKey - Column for filter_option_title (e.g. 'sm_emp_name')
 * @param {string} emailKey - Column for filter_option_title_2 / email (e.g. 'sm_email_id')
 * @returns {Array<{ filter_option_key: string, filter_option_title: string, filter_option_title_2: string|null }>}
 */
const distinctOptionsWithEmail = (rows, idKey, nameKey, emailKey) => {
  const seen = new Set();
  const options = [];
  for (const row of rows) {
    const id = row[idKey];
    const name = row[nameKey];
    const email = row[emailKey];
    if (id == null && name == null) continue;
    const key = String(id ?? name ?? '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const title2 = email != null && String(email).trim() !== '' ? String(email).trim() : null;
    options.push({
      filter_option_key: key,
      filter_option_title: (name && String(name).trim()) || key,
      filter_option_title_2: title2,
    });
  }
  return options;
};

/**
 * Build where condition for cluster query based on role and position ID.
 * @param {string} role - User role (ADMIN, SM, RSM, ASM, PSR, etc.)
 * @param {string|number} positionId - Position/alignment ID from hierarchy
 * @returns {Object} Sequelize where clause for AstraReport query
 */
const buildClusterWhereCondition = (role, positionId) => {
  const roleUpper = role?.toUpperCase();
  const clusterColumn = ROLE_CLUSTER_FILTER_MAP[roleUpper];

  const where = {
    vertical: { [db.Sequelize.Op.ne]: null },
  };

  // Add role-based position filter if column exists and position ID is available
  if (clusterColumn && positionId) {
    where[clusterColumn] = positionId;
  }

  return where;
};

/**
 * Get hierarchy filter options (IH, VH, DH, NSM, SM, ASM, RSM, TM, Division, Cluster) from pc_hierarchy,
 * scoped by user email and role. Optionally scoped by month (time_key in pc_hierarchy).
 * Hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM
 * @param {string} email - User email (from headers)
 * @param {string|null} [monthFilter] - Optional month filter (e.g. current_month, last_month, rolling_quarter). When provided, hierarchy is filtered by time_key.
 * @returns {Promise<{ sm: Array, asm: Array, rsm: Array, tm: Array, division: Array, cluster: Array }>}
 */
export const getHierarchyFilterOptions = async (email, monthFilter = null) => {
  if (!email || typeof email !== 'string' || email.trim() === '') {
    return {};
  }

  let whereClause = {};
  let role = null;
  try {
    const adminResult = await getAdminPositionFromEmail(email);
    const knownRole = adminResult?.role ?? null;
    const ctx = await getHierarchyContextForFilters(email.trim(), knownRole, monthFilter);
    whereClause = ctx.whereClause;
    role = ctx.role ?? knownRole ?? null;
    // For ADMIN (and NSM/DH), whereClause is {} so findAll returns whole PCHierarchy data
  } catch (err) {
    logger.warn('Hierarchy filter options skipped (user not in hierarchy or error)', {
      email,
      error: err?.message,
    });
    return {};
  }

  try {
    const attrList = [
      'ih_alignment_id',
      'ih_emp_name',
      'ih_email_id',
      'vh_alignment_id',
      'vh_emp_name',
      'vh_email_id',
      'dh_alignment_id',
      'dh_emp_name',
      'dh_email_id',
      'nsm_alignment_id',
      'nsm_emp_name',
      'nsm_email_id',
      'sm_alignment_id',
      'sm_emp_name',
      'sm_email_id',
      'asm_alignment_id',
      'asm_emp_name',
      'asm_email_id',
      'rsm_alignment_id',
      'rsm_emp_name',
      'rsm_email_id',
      'emp_position_code',
      'employee_name',
      'psr_email_id',
      'emp_division',
      'division_code',
      'asm_division_code',
      'asm_division',
      'rsm_division_code',
      'rsm_division',
      'sm_division_code',
      'sm_division',
    ];
    const attributes = attrList.map((attr) => [db.sequelize.col(getPCHierarchyField(attr)), attr]);
    const rows = await db.PCHierarchy.findAll({
      where: whereClause,
      attributes,
      raw: true,
    });

    const ihOptions = distinctOptionsWithEmail(
      rows,
      'ih_alignment_id',
      'ih_emp_name',
      'ih_email_id'
    );
    const vhOptions = distinctOptionsWithEmail(
      rows,
      'vh_alignment_id',
      'vh_emp_name',
      'vh_email_id'
    );
    const dhOptions = distinctOptionsWithEmail(
      rows,
      'dh_alignment_id',
      'dh_emp_name',
      'dh_email_id'
    );
    const nsmOptions = distinctOptionsWithEmail(
      rows,
      'nsm_alignment_id',
      'nsm_emp_name',
      'nsm_email_id'
    );
    const smOptions = distinctOptionsWithEmail(
      rows,
      'sm_alignment_id',
      'sm_emp_name',
      'sm_email_id'
    );
    const asmOptions = distinctOptionsWithEmail(
      rows,
      'asm_alignment_id',
      'asm_emp_name',
      'asm_email_id'
    );
    const rsmOptions = distinctOptionsWithEmail(
      rows,
      'rsm_alignment_id',
      'rsm_emp_name',
      'rsm_email_id'
    );
    const tmOptions = distinctOptionsWithEmail(
      rows,
      'emp_position_code',
      'employee_name',
      'psr_email_id'
    );

    const roleUpper = role?.toUpperCase();

    console.log(roleUpper);

    const ROLE_DIVISION_COLUMNS = {
      ADMIN: ['sm_division_code', 'rsm_division_code', 'asm_division_code', 'division_code'],
      SM: ['sm_division_code', 'rsm_division_code', 'asm_division_code', 'division_code'],
      RSM: ['rsm_division_code', 'asm_division_code', 'division_code'],
      ASM: ['asm_division_code', 'division_code'],
      TM: ['division_code'],
    };

    const DIVISION_NAME_BY_CODE_COLUMN = {
      division_code: 'emp_division',
      rsm_division_code: 'rsm_division',
      asm_division_code: 'asm_division',
      sm_division_code: 'sm_division',
    };

    const divisionCodeColumnsForRole = ROLE_DIVISION_COLUMNS[roleUpper] ?? [
      'division_code',
      'rsm_division_code',
      'asm_division_code',
      'sm_division_code',
    ];

    console.log(divisionCodeColumnsForRole);

    const divisionSeen = new Set();
    const divisionOptions = [];
    for (const row of rows) {
      const codeNamePairs = divisionCodeColumnsForRole.map((codeCol) => {
        const nameCol = DIVISION_NAME_BY_CODE_COLUMN[codeCol];
        return [row[codeCol], row[nameCol]];
      });

      console.log(codeNamePairs);

      for (const [division_code, division_name] of codeNamePairs) {
        if (division_code == null || division_code === '') continue;
        if (!division_code || divisionSeen.has(division_code)) continue;
        divisionSeen.add(division_code);
        divisionOptions.push({
          filter_option_key: division_code,
          filter_option_title: division_name,
        });
      }
    }

    // Extract position ID from first row for role-based cluster filtering
    let positionId = null;
    if (rows.length > 0) {
      const positionColumn = ROLE_POSITION_ID_COLUMN[roleUpper];
      if (positionColumn) {
        positionId = rows[0][positionColumn];
      }
    }

    // Cluster options from astra_report.vertical (distinct)
    const clusterWhereCondition = buildClusterWhereCondition(role, positionId);

    const clusterRows = await db.AstraReport.findAll({
      attributes: [[db.sequelize.fn('DISTINCT', db.sequelize.col('vertical')), 'vertical']],
      where: clusterWhereCondition,
      raw: true,
    });

    const clusterSeen = new Set();
    const clusterOptions = [];
    for (const row of clusterRows) {
      const c = row.vertical;
      if (c == null || c === '') continue;
      const key = String(c).trim();
      if (!key || clusterSeen.has(key)) continue;
      clusterSeen.add(key);
      clusterOptions.push({
        filter_option_key: key,
        filter_option_title: key,
      });
    }

    // Build role-wise result: only include hierarchy levels (incl. division & cluster) allowed for this role.
    // Division and cluster: include only when user has multiple division_code in their scope.
    const allowedHierarchy = ROLE_HIERARCHY_FILTERS[roleUpper] ?? [];
    const include = (key) => allowedHierarchy.includes(key);
    const hasMultipleDivisions = divisionOptions.length >= 2;

    return {
      ...(include('ih') && { ih: [ALL_OPTION, ...ihOptions] }),
      ...(include('vh') && { vh: [ALL_OPTION, ...vhOptions] }),
      ...(include('dh') && { dh: [ALL_OPTION, ...dhOptions] }),
      ...(include('nsm') && { nsm: [ALL_OPTION, ...nsmOptions] }),
      ...(include('sm') && { sm: [ALL_OPTION, ...smOptions] }),
      ...(include('asm') && { asm: [ALL_OPTION, ...asmOptions] }),
      ...(include('rsm') && { rsm: [ALL_OPTION, ...rsmOptions] }),
      ...(include('tm') && { tm: [ALL_OPTION, ...tmOptions] }),
      ...(include('division') &&
        hasMultipleDivisions && { division: [ALL_OPTION, ...divisionOptions] }),
      ...(include('cluster') &&
        hasMultipleDivisions && { cluster: [ALL_OPTION, ...clusterOptions] }),
      // Include role for downstream consumers to determine hierarchy-based filter visibility
      _role: roleUpper ?? null,
    };
  } catch (err) {
    logger.warn('Error fetching hierarchy filter options', {
      email,
      error: err?.message,
    });
    return {};
  }
};
