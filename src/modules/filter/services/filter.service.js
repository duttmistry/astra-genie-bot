/**
 * Filter service
 * Fetches filter options by field_name: SM, RSM, ASM, TM from pc_hierarchy;
 * CLUSTER and DIVISION from gbq_vertical_division_mapping.
 */
import db from '../../../models/index.js';
import { Op } from 'sequelize';
import logger from '../../../utils/logger.js';
import { getPCHierarchyField } from '../../../utils/pc-hierarchy.util.js';

const { sequelize } = db;

/**
 * Build distinct options from PCHierarchy rows by (alignment_id, emp_code) so same alignment_id
 * with different emp_code returns separate options. Includes email as title_2 and emp_code in response.
 * For alignment_id = 0: include only when emp_name OR alignment_name has a value; otherwise exclude.
 * @param {Array<Object>} rows - Raw rows
 * @param {string} idKey - Column for filter_option_key (alignment/position id)
 * @param {string} nameKey - Column for filter_option_title (emp_name)
 * @param {string} emailKey - Column for filter_option_title_2
 * @param {string} [alignmentNameKey] - Optional: alignment_name column (e.g. asm_alignment_name)
 * @param {string} [empCodeKey] - Optional: emp_code column (e.g. rsm_emp_code). When set, distinct by (id, emp_code).
 * @returns {Array<{ filter_option_key: string, filter_option_title: string, filter_option_title_2: string|null, filter_option_emp_code: string|number|null }>}
 */
const distinctOptionsWithEmail = (
  rows,
  idKey,
  nameKey,
  emailKey,
  alignmentNameKey = null,
  empCodeKey = null
) => {
  const seen = new Set();
  const options = [];
  for (const row of rows) {
    const id = row[idKey];
    const empCode = empCodeKey != null ? row[empCodeKey] : null;
    const name = row[nameKey];
    const alignmentName = alignmentNameKey ? row[alignmentNameKey] : null;
    const email = row[emailKey];
    if (id == null && name == null && alignmentName == null) continue;
    const key = String(id ?? name ?? alignmentName ?? '').trim();
    if (!key) continue;
    const compositeKey = empCodeKey != null ? `${key}_${empCode ?? ''}` : key;
    if (seen.has(compositeKey)) continue;

    // When alignment_id/id is 0: only include if emp_name or alignment_name has a value; otherwise remove
    const idIsZero = id === 0 || id === '0' || String(id).trim() === '0';
    const empNameEmpty = !name || String(name).trim() === '';
    const hasAlignmentName =
      alignmentNameKey && alignmentName != null && String(alignmentName).trim() !== '';
    if (idIsZero && empNameEmpty && !hasAlignmentName) continue;

    seen.add(compositeKey);
    const title2 = email != null && String(email).trim() !== '' ? String(email).trim() : null;
    const displayTitle =
      (name && String(name).trim()) ||
      (alignmentName && alignmentNameKey && String(alignmentName).trim()) ||
      key;
    const option = {
      filter_option_key: key,
      filter_option_title: displayTitle,
      filter_option_title_2: title2,
    };
    if (empCodeKey != null) {
      option.filter_option_emp_code = empCode != null && empCode !== '' ? empCode : null;
    }
    options.push(option);
  }
  return options;
};

/**
 * Build additional WHERE conditions from body filters for PCHierarchy.
 * For cluster filter, fetches division codes from GbqVerticalDivisionMapping first.
 * @param {Object} bodyFilters - { ih, vh, dh, nsm, sm, rsm, asm, tm, cluster, division } arrays
 * @param {string|null} excludeField - Field to exclude from body filters (lowercase)
 * @returns {Promise<Object>} Sequelize where conditions to merge with scope
 */
const buildBodyFilterWhere = async (bodyFilters = {}, excludeField = null) => {
  const excluded = excludeField ? String(excludeField).toLowerCase() : null;
  const conditions = [];
  const ih =
    excluded === 'ih'
      ? []
      : Array.isArray(bodyFilters.ih)
        ? bodyFilters.ih.filter((v) => v != null && v !== '')
        : [];
  const vh =
    excluded === 'vh'
      ? []
      : Array.isArray(bodyFilters.vh)
        ? bodyFilters.vh.filter((v) => v != null && v !== '')
        : [];
  const dh =
    excluded === 'dh'
      ? []
      : Array.isArray(bodyFilters.dh)
        ? bodyFilters.dh.filter((v) => v != null && v !== '')
        : [];
  const nsm =
    excluded === 'nsm'
      ? []
      : Array.isArray(bodyFilters.nsm)
        ? bodyFilters.nsm.filter((v) => v != null && v !== '')
        : [];
  const sm =
    excluded === 'sm'
      ? []
      : Array.isArray(bodyFilters.sm)
        ? bodyFilters.sm.filter((v) => v != null && v !== '')
        : [];
  const rsm =
    excluded === 'rsm'
      ? []
      : Array.isArray(bodyFilters.rsm)
        ? bodyFilters.rsm.filter((v) => v != null && v !== '')
        : [];
  const asm =
    excluded === 'asm'
      ? []
      : Array.isArray(bodyFilters.asm)
        ? bodyFilters.asm.filter((v) => v != null && v !== '')
        : [];
  const tm =
    excluded === 'tm'
      ? []
      : Array.isArray(bodyFilters.tm)
        ? bodyFilters.tm.filter((v) => v != null && v !== '')
        : [];
  const division =
    excluded === 'division'
      ? []
      : Array.isArray(bodyFilters.division)
        ? bodyFilters.division.filter((v) => v != null && String(v).trim() !== '')
        : [];
  const cluster =
    excluded === 'cluster'
      ? []
      : Array.isArray(bodyFilters.cluster)
        ? bodyFilters.cluster.filter((v) => v != null && String(v).trim() !== '')
        : [];

  if (ih.length > 0) conditions.push({ ih_alignment_id: { [Op.in]: ih } });
  if (vh.length > 0) conditions.push({ vh_alignment_id: { [Op.in]: vh } });
  if (dh.length > 0) conditions.push({ dh_alignment_id: { [Op.in]: dh } });
  if (nsm.length > 0) conditions.push({ nsm_alignment_id: { [Op.in]: nsm } });
  if (sm.length > 0) conditions.push({ sm_alignment_id: { [Op.in]: sm } });
  if (rsm.length > 0) conditions.push({ rsm_alignment_id: { [Op.in]: rsm } });
  if (asm.length > 0) conditions.push({ asm_alignment_id: { [Op.in]: asm } });
  if (tm.length > 0) conditions.push({ emp_position_code: { [Op.in]: tm } });
  if (division.length > 0) {
    const normalizedDivision = division.map((v) => String(v).toLowerCase());
    conditions.push({
      [Op.or]: [
        { division_code: { [Op.in]: division } },
        sequelize.where(sequelize.fn('LOWER', sequelize.col(getPCHierarchyField('emp_division'))), {
          [Op.in]: normalizedDivision,
        }),
      ],
    });
  }
  if (cluster.length > 0) {
    const normalizedCluster = cluster.map((v) => String(v).toLowerCase());
    const clusterRows = await db.GbqVerticalDivisionMapping.findAll({
      attributes: ['DIVISION_CODE'],
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('CLUSTER_ACTUAL')), {
        [Op.in]: normalizedCluster,
      }),
      raw: true,
    });
    const divisionCodes = [
      ...new Set(clusterRows.map((r) => r.DIVISION_CODE).filter((c) => c != null && c !== '')),
    ];
    if (divisionCodes.length > 0) {
      conditions.push({ division_code: { [Op.in]: divisionCodes } });
    } else {
      return { [Op.and]: [{ emp_position_code: -99999 }] };
    }
  }
  if (conditions.length === 0) return {};
  return { [Op.and]: conditions };
};

/**
 * Get filter options from pc_hierarchy for IH, VH, DH, NSM, SM, RSM, ASM, TM.
 * Scope: role-based whereClause (ADMIN = none; others = subtree for that email).
 * @param {string} fieldName - IH | VH | DH | NSM | SM | RSM | ASM | TM
 * @param {string} [searchValue] - Optional search string (ILIKE on name, email, id, emp_code)
 * @param {Object} [hierarchyWhereClause] - Role-scoped where for PCHierarchy (empty for ADMIN)
 * @param {Object} [bodyFilters] - Optional: ih, vh, dh, nsm, sm, rsm, asm, tm, cluster, division arrays
 * @param {string|null} excludeField - Field to exclude from body filters (lowercase)
 * @returns {Promise<Array>}
 */
const getFromPCHierarchy = async (
  fieldName,
  searchValue,
  hierarchyWhereClause = {},
  bodyFilters = {},
  excludeField = null
) => {
  const columnMap = {
    IH: {
      id: 'ih_alignment_id',
      name: 'ih_emp_name',
      alignmentName: 'ih_alignment_name',
      email: 'ih_email_id',
      empCode: 'ih_emp_code',
    },
    VH: {
      id: 'vh_alignment_id',
      name: 'vh_emp_name',
      alignmentName: 'vh_alignment_name',
      email: 'vh_email_id',
      empCode: 'vh_emp_code',
    },
    DH: {
      id: 'dh_alignment_id',
      name: 'dh_emp_name',
      alignmentName: 'dh_alignment_name',
      email: 'dh_email_id',
      empCode: 'dh_emp_code',
    },
    NSM: {
      id: 'nsm_alignment_id',
      name: 'nsm_emp_name',
      alignmentName: 'nsm_alignment_name',
      email: 'nsm_email_id',
      empCode: 'nsm_emp_code',
    },
    SM: {
      id: 'sm_alignment_id',
      name: 'sm_emp_name',
      alignmentName: 'sm_alignment_name',
      email: 'sm_email_id',
      empCode: 'sm_emp_code',
    },
    RSM: {
      id: 'rsm_alignment_id',
      name: 'rsm_emp_name',
      alignmentName: 'rsm_alignment_name',
      email: 'rsm_email_id',
      empCode: 'rsm_emp_code',
    },
    ASM: {
      id: 'asm_alignment_id',
      name: 'asm_emp_name',
      alignmentName: 'asm_alignment_name',
      email: 'asm_email_id',
      empCode: 'asm_emp_code',
    },
    TM: {
      id: 'emp_position_code',
      name: 'employee_name',
      alignmentName: 'emp_position',
      email: 'psr_email_id',
      empCode: 'employee_cd',
    },
  };
  const cols = columnMap[fieldName];
  if (!cols) return [];

  // Use DB column names (uppercase) in SELECT with alias to attribute name so WHERE and raw rows match
  const attributes = [
    [sequelize.col(getPCHierarchyField(cols.id)), cols.id],
    [sequelize.col(getPCHierarchyField(cols.name)), cols.name],
    [sequelize.col(getPCHierarchyField(cols.email)), cols.email],
    [sequelize.col(getPCHierarchyField(cols.empCode)), cols.empCode],
  ];
  if (cols.alignmentName) {
    attributes.push([sequelize.col(getPCHierarchyField(cols.alignmentName)), cols.alignmentName]);
  }
  const scopeWhere =
    hierarchyWhereClause &&
    typeof hierarchyWhereClause === 'object' &&
    Object.keys(hierarchyWhereClause).length > 0
      ? hierarchyWhereClause
      : {};
  const searchTerm =
    searchValue != null && typeof searchValue === 'string' ? searchValue.trim() : '';
  const hasSearch = searchTerm.length > 0;
  const searchWhere = hasSearch
    ? {
        [Op.or]: [
          sequelize.where(sequelize.cast(sequelize.col(getPCHierarchyField(cols.id)), 'VARCHAR'), {
            [Op.iLike]: `%${searchTerm}%`,
          }),
          { [cols.name]: { [Op.iLike]: `%${searchTerm}%` } },
          { [cols.email]: { [Op.iLike]: `%${searchTerm}%` } },
          sequelize.where(
            sequelize.cast(sequelize.col(getPCHierarchyField(cols.empCode)), 'VARCHAR'),
            { [Op.iLike]: `%${searchTerm}%` }
          ),
        ],
      }
    : {};
  const bodyWhere = await buildBodyFilterWhere(bodyFilters, excludeField);
  const hasWhereContent = (obj) =>
    obj && (Object.keys(obj).length > 0 || obj[Op.and] != null || obj[Op.or] != null);
  const parts = [scopeWhere, bodyWhere, hasSearch ? searchWhere : null].filter(hasWhereContent);
  const where = parts.length > 1 ? { [Op.and]: parts } : parts[0] || {};

  const rows = await db.PCHierarchy.findAll({
    where,
    attributes,
    raw: true,
  });

  const options = distinctOptionsWithEmail(
    rows,
    cols.id,
    cols.name,
    cols.email,
    cols.alignmentName || undefined,
    cols.empCode || undefined
  );
  return options;
};

/**
 * Build WHERE for GbqVerticalDivisionMapping from body filters.
 * Returns { where, hasFilters } - hasFilters is true when cluster or division arrays have values.
 * @param {Object} bodyFilters - { cluster, division } arrays
 * @param {string|null} excludeField - Field to exclude from body filters (lowercase)
 * @returns {{ where: Object, hasFilters: boolean }}
 */
const buildGbqBodyFilterWhere = (bodyFilters = {}, excludeField = null) => {
  const excluded = excludeField ? String(excludeField).toLowerCase() : null;
  const conditions = [];
  const cluster =
    excluded === 'cluster'
      ? []
      : Array.isArray(bodyFilters.cluster)
        ? bodyFilters.cluster.filter((v) => v != null && String(v).trim() !== '')
        : [];
  const division =
    excluded === 'division'
      ? []
      : Array.isArray(bodyFilters.division)
        ? bodyFilters.division.filter((v) => v != null && String(v).trim() !== '')
        : [];
  if (cluster.length > 0) {
    const normalizedCluster = cluster.map((v) => String(v).toLowerCase());
    conditions.push(
      sequelize.where(sequelize.fn('LOWER', sequelize.col('CLUSTER_ACTUAL')), {
        [Op.in]: normalizedCluster,
      })
    );
  }
  if (division.length > 0) {
    const normalizedDivision = division.map((v) => String(v).toLowerCase());
    conditions.push({
      [Op.or]: [
        { DIVISION_CODE: { [Op.in]: division } },
        sequelize.where(sequelize.fn('LOWER', sequelize.col('EMP_DIVISION')), {
          [Op.in]: normalizedDivision,
        }),
      ],
    });
  }
  const hasFilters = conditions.length > 0;
  return { where: hasFilters ? { [Op.and]: conditions } : {}, hasFilters };
};

/**
 * Get user's accessible division codes from PCHierarchy based on their hierarchy scope and role.
 * For ADMIN (no hierarchy scope), returns empty array to indicate all divisions are accessible.
 * For hierarchy roles, uses role-wise division columns:
 * - ADMIN, SM: SM_DIVISION_CODE, RSM_DIVISION_CODE, ASM_DIVISION_CODE, DIVISION_CODE
 * - RSM: RSM_DIVISION_CODE, ASM_DIVISION_CODE, DIVISION_CODE
 * - ASM: ASM_DIVISION_CODE, DIVISION_CODE
 * - TM: DIVISION_CODE
 * - Others (IH, VH, DH, NSM, PSR): all four columns (DIVISION_CODE, RSM_DIVISION_CODE, ASM_DIVISION_CODE, SM_DIVISION_CODE)
 * @param {Object} hierarchyWhereClause - Role-scoped where clause for PCHierarchy
 * @param {string|null} role - User role
 * @returns {Promise<Array<string>>} Array of division codes the user has access to
 */
const getUserAccessibleDivisions = async (hierarchyWhereClause = {}, role = null) => {

  // Proper empty check (handles Sequelize Symbol keys like Op.and)
  const hasConditions =
    hierarchyWhereClause &&
    typeof hierarchyWhereClause === 'object' &&
    (Object.keys(hierarchyWhereClause).length > 0 ||
      Object.getOwnPropertySymbols(hierarchyWhereClause).length > 0);

  // If ADMIN or no scope → return empty (means all divisions allowed)
  if (!hasConditions || role?.toUpperCase() === 'ADMIN') {
    console.log('No Hierarchy Scope or ADMIN role');
    return [];
  }

  const roleUpper = typeof role === 'string' ? role.toUpperCase() : null;

  const ROLE_DIVISION_COLUMNS = {
    SM: ['sm_division_code', 'rsm_division_code', 'asm_division_code', 'division_code'],
    RSM: ['rsm_division_code', 'asm_division_code', 'division_code'],
    ASM: ['asm_division_code', 'division_code'],
    TM: ['division_code'],
  };

  const divisionAttrs = ROLE_DIVISION_COLUMNS[roleUpper] ?? ['division_code'];

  const attributes = divisionAttrs.map((attr) => [sequelize.col(getPCHierarchyField(attr)), attr]);

  const rows = await db.PCHierarchy.findAll({
    where: hierarchyWhereClause,
    attributes,
    raw: true,
  });

  const codes = new Set();

  for (const row of rows) {
    for (const attr of divisionAttrs) {
      const val = row[attr];
      if (!val || String(val).trim() === '') continue;
      codes.add(String(val).trim());
    }
  }

  return Array.from(codes);
};

/**
 * Get distinct CLUSTER or DIVISION options from gbq_vertical_division_mapping
 * @param {string} fieldName - CLUSTER | DIVISION
 * @param {string} [searchValue] - Optional search string
 * @param {Object} [bodyFilters] - Optional: cluster, division arrays to scope data
 * @param {string|null} excludeField - Field to exclude from body filters (lowercase)
 * @param {Object} [hierarchyWhereClause] - Role-scoped where for PCHierarchy (for non-admin hierarchy roles with multiple divisions)
 * @param {string|null} [role] - User role (for role-wise division scoping)
 * @returns {Promise<Array>}
 */
const getFromGbqVerticalDivisionMapping = async (
  fieldName,
  searchValue,
  bodyFilters = {},
  excludeField = null,
  hierarchyWhereClause = {},
  role = null
) => {
  const { sequelize } = db;
  const where = {};
  const { where: bodyWhere, hasFilters: hasBodyFilter } = buildGbqBodyFilterWhere(
    bodyFilters,
    excludeField
  );

  // Get user's accessible divisions based on their hierarchy scope and role
  const accessibleDivisions = await getUserAccessibleDivisions(hierarchyWhereClause, role);
  const hasHierarchyScope = accessibleDivisions.length > 0;

  if (fieldName === 'CLUSTER') {
    const col = 'CLUSTER_ACTUAL';
    if (searchValue && searchValue.trim()) {
      where[col] = { [Op.iLike]: `%${String(searchValue).trim()}%` };
    }
    const hasSearch = Object.keys(where).length > 0;

    // Build hierarchy scope condition for non-admin roles with multiple divisions
    const hierarchyScopeWhere = hasHierarchyScope
      ? { DIVISION_CODE: { [Op.in]: accessibleDivisions } }
      : {};
    const hasHierarchyScopeFilter = Object.keys(hierarchyScopeWhere).length > 0;

    // Combine all conditions: hierarchy scope + body filters + search
    const allConditions = [
      hasHierarchyScopeFilter ? hierarchyScopeWhere : null,
      hasBodyFilter ? bodyWhere : null,
      hasSearch ? where : null,
    ].filter((c) => c != null);

    const finalWhere =
      allConditions.length > 1
        ? { [Op.and]: allConditions }
        : allConditions.length === 1
          ? allConditions[0]
          : undefined;

    const rows = await db.GbqVerticalDivisionMapping.findAll({
      attributes: [[sequelize.fn('DISTINCT', sequelize.col(col)), 'value']],
      where: finalWhere,
      raw: true,
    });
    const seen = new Set();
    return rows
      .map((r) => r.value)
      .filter(
        (v) => v != null && String(v).trim() !== '' && !seen.has(String(v)) && seen.add(String(v))
      )
      .map((v) => ({
        filter_option_key: String(v).trim(),
        filter_option_title: String(v).trim(),
        filter_option_title_2: null,
      }));
  }

  if (fieldName === 'DIVISION') {
    const pattern = searchValue && searchValue.trim() ? `%${String(searchValue).trim()}%` : null;
    const searchClause = pattern
      ? {
          [Op.or]: [
            { EMP_DIVISION: { [Op.iLike]: pattern } },
            sequelize.where(sequelize.cast(sequelize.col('DIVISION_CODE'), 'VARCHAR'), {
              [Op.iLike]: pattern,
            }),
          ],
        }
      : {};
    const hasSearch = pattern != null && pattern.length > 0;

    // Build hierarchy scope condition for non-admin roles with multiple divisions
    const hierarchyScopeWhere = hasHierarchyScope
      ? { DIVISION_CODE: { [Op.in]: accessibleDivisions } }
      : {};
    const hasHierarchyScopeFilter = Object.keys(hierarchyScopeWhere).length > 0;

    // Combine all conditions: hierarchy scope + body filters + search
    const allConditions = [
      hasHierarchyScopeFilter ? hierarchyScopeWhere : null,
      hasBodyFilter ? bodyWhere : null,
      hasSearch ? searchClause : null,
    ].filter((c) => c != null);

    const divFinalWhere =
      allConditions.length > 1
        ? { [Op.and]: allConditions }
        : allConditions.length === 1
          ? allConditions[0]
          : undefined;

    const rows = await db.GbqVerticalDivisionMapping.findAll({
      attributes: ['DIVISION_CODE', 'EMP_DIVISION'],
      where: divFinalWhere,
      raw: true,
    });
    const seen = new Set();
    const options = [];
    for (const row of rows) {
      const code = row.DIVISION_CODE;
      const name = row.EMP_DIVISION;
      const key = code != null ? String(code) : (name && String(name).trim()) || '';
      if (!key || seen.has(key)) continue;
      seen.add(key);
      options.push({
        filter_option_key: key,
        filter_option_title: (name && String(name).trim()) || key,
        filter_option_title_2: null,
      });
    }
    return options;
  }

  return [];
};

/**
 * Get filter options by field_name, scoped by role (PCHierarchy whereClause for hierarchy fields).
 * For non-admin roles with multiple divisions, CLUSTER and DIVISION searches are restricted to
 * divisions within the user's hierarchy scope.
 * @param {string} fieldName - IH, VH, DH, NSM, SM, RSM, ASM, TM, CLUSTER, DIVISION
 * @param {string} [searchValue] - Optional; when provided, filters options by ILIKE
 * @param {Object} [hierarchyWhereClause] - Role-scoped where for PCHierarchy (empty for ADMIN; used for all field types)
 * @param {Object} [bodyFilters] - Optional: ih, vh, dh, nsm, sm, rsm, asm, tm, cluster, division arrays
 * @returns {Promise<Array<{ filter_option_key, filter_option_title, filter_option_title_2 }>>}
 */
export const getFilterOptions = async (
  fieldName,
  searchValue,
  hierarchyWhereClause = {},
  bodyFilters = {},
  role = null
) => {
  const normalized = (fieldName || '').toString().toUpperCase();
  const excludeField = normalized.toLowerCase();

  switch (normalized) {
    case 'IH':
    case 'VH':
    case 'DH':
    case 'NSM':
    case 'SM':
    case 'RSM':
    case 'ASM':
    case 'TM':
      return getFromPCHierarchy(
        normalized,
        searchValue,
        hierarchyWhereClause,
        bodyFilters,
        excludeField
      );
    case 'CLUSTER':
    case 'DIVISION':
      return getFromGbqVerticalDivisionMapping(
        normalized,
        searchValue,
        bodyFilters,
        excludeField,
        hierarchyWhereClause,
        role
      );
    default:
      logger.warn('Filter service: unknown field_name', { fieldName: normalized });
      return [];
  }
};
