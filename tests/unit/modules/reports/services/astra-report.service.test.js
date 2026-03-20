import { jest } from '@jest/globals';
import { Op } from 'sequelize';

const SERVICE_PATH = '../../../../../src/modules/reports/services/astra-report.service.js';

describe('astra-report.service', () => {
  let queryMock;
  let loggerErrorMock;
  let loggerInfoMock;
  let BUILD_TIME_KEY_MONTH_FILTERMock;
  let envMock;
  let adminFindOneMock;
  let emailWhereMock;
  let pchierarchyFindAllMock;
  let pchierarchyFindOneMock;
  let getExcludedDivisionCodesMock;
  let buildDivisionExclusionSqlMock;
  let getPCHierarchyFieldMock;

  const importService = async () => {
    jest.resetModules();

    queryMock = jest.fn().mockImplementation((sql) => {
      if (sql && sql.includes('COUNT(*)')) {
        return Promise.resolve([{ count: 0 }]);
      }
      return Promise.resolve([]);
    });

    loggerErrorMock = jest.fn();
    loggerInfoMock = jest.fn();
    BUILD_TIME_KEY_MONTH_FILTERMock = jest.fn().mockReturnValue({});
    envMock = { DB_SCHEMA: 'gg_india_sfe' };
    adminFindOneMock = jest.fn();
    emailWhereMock = jest.fn(() => ({}));
    pchierarchyFindAllMock = jest.fn().mockResolvedValue([
      {
        emp_position_code: 30,
        asm_alignment_id: 20,
        rsm_alignment_id: 10,
        sm_alignment_id: 5,
        nsm_alignment_id: 4,
        dh_alignment_id: 3,
        vh_alignment_id: 2,
        ih_alignment_id: 1,
      },
    ]);
    pchierarchyFindOneMock = jest.fn();
    getExcludedDivisionCodesMock = jest.fn().mockResolvedValue([]);
    buildDivisionExclusionSqlMock = jest.fn().mockReturnValue('');
    getPCHierarchyFieldMock = jest.fn((attr) => attr.toUpperCase());

    const QueryTypes = { SELECT: 'SELECT' };
    const pchierarchyRawAttributes = {
      emp_position_code: { field: 'EMP_POSITION_CODE' },
      employee_cd: { field: 'EMPLOYEE_CD' },
      asm_alignment_id: { field: 'ASM_ALIGNMENT_ID' },
      asm_emp_code: { field: 'ASM_EMP_CODE' },
      rsm_alignment_id: { field: 'RSM_ALIGNMENT_ID' },
      rsm_emp_code: { field: 'RSM_EMP_CODE' },
      sm_alignment_id: { field: 'SM_ALIGNMENT_ID' },
      sm_emp_code: { field: 'SM_EMP_CODE' },
      nsm_alignment_id: { field: 'NSM_ALIGNMENT_ID' },
      nsm_emp_code: { field: 'NSM_EMP_CODE' },
      dh_alignment_id: { field: 'DH_ALIGNMENT_ID' },
      dh_emp_code: { field: 'DH_EMP_CODE' },
      vh_alignment_id: { field: 'VH_ALIGNMENT_ID' },
      vh_emp_code: { field: 'VH_EMP_CODE' },
      ih_alignment_id: { field: 'IH_ALIGNMENT_ID' },
      ih_emp_code: { field: 'IH_EMP_CODE' },
    };
    const sequelizeColMock = jest.fn((name) => ({ col: name }));

    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: {
        sequelize: {
          query: queryMock,
          QueryTypes,
          col: sequelizeColMock,
        },
        Sequelize: { QueryTypes },
        AdminUsers: { findOne: adminFindOneMock },
        PCHierarchy: {
          findOne: pchierarchyFindOneMock,
          findAll: pchierarchyFindAllMock,
          rawAttributes: pchierarchyRawAttributes,
        },
      },
    }));

    jest.unstable_mockModule('../../../../../src/utils/astra-report.util.js', () => ({
      ASTRA_REPORT_ROLES: ['PSR', 'ASM', 'RSM'],
      BUILD_TIME_KEY_MONTH_FILTER: BUILD_TIME_KEY_MONTH_FILTERMock,
      distinctValues: (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))],
      distinctValuesByCompositeKey: (rows, idKey, empCodeKey) => {
        const seen = new Set();
        const ids = [];
        for (const row of rows) {
          const id = row[idKey];
          const empCode = row[empCodeKey];
          const k = `${id}_${empCode}`;
          if (seen.has(k)) continue;
          seen.add(k);
          if (id != null && id !== '') ids.push(id);
        }
        return ids;
      },
      emailWhere: emailWhereMock,
      normalizeEmail: (e) => e?.trim().toLowerCase() || '',
      isMonthFilterActive: jest.fn().mockImplementation((m) => m != null && m !== ''),
    }));

    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: envMock,
    }));

    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: {
        error: loggerErrorMock,
        info: loggerInfoMock,
        warn: jest.fn(),
        debug: jest.fn(),
      },
    }));

    jest.unstable_mockModule(
      '../../../../../src/utils/pc-hierarchy.util.js',
      () => ({ getPCHierarchyField: getPCHierarchyFieldMock })
    );

    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/utils/astra-report-excluded-divisions.util.js',
      () => ({ getExcludedDivisionCodes: getExcludedDivisionCodesMock })
    );

    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/services/mv-astra-report.service.js',
      () => ({ buildDivisionExclusionSql: buildDivisionExclusionSqlMock })
    );

    return import(SERVICE_PATH);
  };

  // -----------------------------------------------------------------
  // getAdminPositionFromEmail
  // -----------------------------------------------------------------
  describe('getAdminPositionFromEmail', () => {
    test('returns { role: ADMIN } when active admin found, normalizes email', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce({ email: 'admin@test.com', status: true });

      const result = await mod.getAdminPositionFromEmail('  Admin@Test.com  ');

      expect(emailWhereMock).toHaveBeenCalledWith('email', 'admin@test.com');
      expect(adminFindOneMock).toHaveBeenCalledWith({ where: expect.any(Object), raw: true });
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Admin user found',
        expect.objectContaining({ email: 'admin@test.com', role: 'ADMIN' })
      );
      expect(result).toEqual({ role: 'ADMIN' });
    });

    test('returns null when admin user not found (null)', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce(null);

      const result = await mod.getAdminPositionFromEmail('user@test.com');

      expect(result).toBeNull();
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'User is not an admin',
        expect.objectContaining({ email: 'user@test.com' })
      );
    });

    test('returns null when admin user has status false', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce({ email: 'user@test.com', status: false });

      const result = await mod.getAdminPositionFromEmail('user@test.com');

      expect(result).toBeNull();
    });

    test('throws user-friendly error and logs on DB failure', async () => {
      const mod = await importService();
      adminFindOneMock.mockRejectedValueOnce(new Error('DB connection failed'));

      await expect(mod.getAdminPositionFromEmail('admin@test.com')).rejects.toThrow(
        'Database connection error while checking admin status. Please try again later.'
      );
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error getting admin position codes',
        expect.objectContaining({ email: 'admin@test.com', error: 'DB connection failed' })
      );
    });
  });

  // -----------------------------------------------------------------
  // getPositionFromEmail
  // -----------------------------------------------------------------
  describe('getPositionFromEmail', () => {
    test('ASM role: returns hierarchy with tmPositionCodes, asmPositionCodes, rsmPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        asm_email_id: 'asm@test.com',
        asm_alignment_id: 50,
        asm_emp_code: 'A50',
        rsm_alignment_id: 10,
        rsm_emp_code: 'R10',
        emp_position_code: 99,
        employee_cd: 'E99',
        sm_alignment_id: 5,
        sm_emp_code: 'S5',
        nsm_alignment_id: 4,
        nsm_emp_code: 'N4',
        dh_alignment_id: 3,
        dh_emp_code: 'D3',
        vh_alignment_id: 2,
        vh_emp_code: 'V2',
        ih_alignment_id: 1,
        ih_emp_code: 'I1',
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          rsm_alignment_id: 10, rsm_emp_code: 'R10',
          asm_alignment_id: 50, asm_emp_code: 'A50',
          emp_position_code: 60, employee_cd: 'E60',
        },
        {
          rsm_alignment_id: 10, rsm_emp_code: 'R10',
          asm_alignment_id: 50, asm_emp_code: 'A50',
          emp_position_code: 61, employee_cd: 'E61',
        },
      ]);

      const result = await mod.getPositionFromEmail('asm@test.com');

      expect(result.role).toBe('ASM');
      expect(result.rsmPositionCodes).toContain(10);
      expect(result.asmPositionCodes).toContain(50);
      expect(result.tmPositionCodes).toEqual(expect.arrayContaining([60, 61]));
      expect(result.smPositionCodes).toBeUndefined();
    });

    test('IH role: returns all hierarchy levels including ihPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        ih_email_id: 'ih@test.com',
        ih_alignment_id: 1, ih_emp_code: 'I1',
        vh_alignment_id: 2, vh_emp_code: 'V2',
        dh_alignment_id: 3, dh_emp_code: 'D3',
        nsm_alignment_id: 4, nsm_emp_code: 'N4',
        sm_alignment_id: 5, sm_emp_code: 'S5',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          ih_alignment_id: 1, ih_emp_code: 'I1',
          vh_alignment_id: 2, vh_emp_code: 'V2',
          dh_alignment_id: 3, dh_emp_code: 'D3',
          nsm_alignment_id: 4, nsm_emp_code: 'N4',
          sm_alignment_id: 5, sm_emp_code: 'S5',
          rsm_alignment_id: 10, rsm_emp_code: 'R10',
          asm_alignment_id: 50, asm_emp_code: 'A50',
          emp_position_code: 60, employee_cd: 'E60',
        },
      ]);

      const result = await mod.getPositionFromEmail('ih@test.com');

      expect(result.role).toBe('IH');
      expect(result.tmPositionCodes).toBeDefined();
      expect(result.asmPositionCodes).toBeDefined();
      expect(result.rsmPositionCodes).toBeDefined();
      expect(result.smPositionCodes).toBeDefined();
      expect(result.nsmPositionCodes).toBeDefined();
      expect(result.dhPositionCodes).toBeDefined();
      expect(result.vhPositionCodes).toBeDefined();
      expect(result.ihPositionCodes).toBeDefined();
    });

    test('VH role: returns hierarchy levels including vhPositionCodes but not ihPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        vh_email_id: 'vh@test.com',
        vh_alignment_id: 2, vh_emp_code: 'V2',
        dh_alignment_id: 3, dh_emp_code: 'D3',
        nsm_alignment_id: 4, nsm_emp_code: 'N4',
        sm_alignment_id: 5, sm_emp_code: 'S5',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('vh@test.com');

      expect(result.role).toBe('VH');
      expect(result.vhPositionCodes).toBeDefined();
      expect(result.ihPositionCodes).toBeUndefined();
    });

    test('DH role: has dhPositionCodes, no vhPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        dh_email_id: 'dh@test.com',
        dh_alignment_id: 3, dh_emp_code: 'D3',
        nsm_alignment_id: 4, nsm_emp_code: 'N4',
        sm_alignment_id: 5, sm_emp_code: 'S5',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
        vh_alignment_id: null, vh_emp_code: null,
        ih_alignment_id: null, ih_emp_code: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('dh@test.com');

      expect(result.role).toBe('DH');
      expect(result.dhPositionCodes).toBeDefined();
      expect(result.vhPositionCodes).toBeUndefined();
      expect(result.ihPositionCodes).toBeUndefined();
    });

    test('NSM role: has nsmPositionCodes, no dhPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        nsm_email_id: 'nsm@test.com',
        nsm_alignment_id: 4, nsm_emp_code: 'N4',
        sm_alignment_id: 5, sm_emp_code: 'S5',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
        dh_alignment_id: null, dh_emp_code: null,
        vh_alignment_id: null, ih_alignment_id: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('nsm@test.com');

      expect(result.role).toBe('NSM');
      expect(result.nsmPositionCodes).toBeDefined();
      expect(result.dhPositionCodes).toBeUndefined();
    });

    test('SM role: has smPositionCodes, no nsmPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        sm_email_id: 'sm@test.com',
        sm_alignment_id: 5, sm_emp_code: 'S5',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
        nsm_alignment_id: null, dh_alignment_id: null, vh_alignment_id: null, ih_alignment_id: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('sm@test.com');

      expect(result.role).toBe('SM');
      expect(result.smPositionCodes).toBeDefined();
      expect(result.nsmPositionCodes).toBeUndefined();
    });

    test('RSM role: has tm/asm/rsmPositionCodes, no smPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        rsm_email_id: 'rsm@test.com',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        emp_position_code: 99, employee_cd: 'E99',
        sm_alignment_id: null, nsm_alignment_id: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('rsm@test.com');

      expect(result.role).toBe('RSM');
      expect(result.rsmPositionCodes).toBeDefined();
      expect(result.smPositionCodes).toBeUndefined();
    });

    test('PSR role: only tmPositionCodes/asmPositionCodes/rsmPositionCodes', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        psr_email_id: 'psr@test.com',
        emp_position_code: 99, employee_cd: 'E99',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        sm_alignment_id: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('psr@test.com');

      expect(result.role).toBe('PSR');
      expect(result.tmPositionCodes).toBeDefined();
      expect(result.smPositionCodes).toBeUndefined();
    });

    test('with monthFilter: BUILD_TIME_KEY_MONTH_FILTER called and hierarchy findAll uses timeKey', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'filter' });
      pchierarchyFindOneMock.mockResolvedValueOnce({
        asm_email_id: 'asm@test.com',
        asm_alignment_id: 50, asm_emp_code: 'A50',
        rsm_alignment_id: 10, rsm_emp_code: 'R10',
        emp_position_code: 99, employee_cd: 'E99',
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      const result = await mod.getPositionFromEmail('asm@test.com', 'current_month');
      expect(result.role).toBe('ASM');
      expect(BUILD_TIME_KEY_MONTH_FILTERMock).toHaveBeenCalledWith('current_month');
      expect(pchierarchyFindAllMock).toHaveBeenCalled();
    });

    test('throws "not found" error when user not in hierarchy', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce(null);

      await expect(mod.getPositionFromEmail('nobody@test.com')).rejects.toThrow('not found');
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error getting position codes - user error',
        expect.any(Object)
      );
    });

    test('throws "Unable to identify" error when role cannot be determined', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        psr_email_id: null, asm_email_id: null, rsm_email_id: null,
        sm_email_id: null, nsm_email_id: null, dh_email_id: null,
        vh_email_id: null, ih_email_id: null,
      });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      await expect(mod.getPositionFromEmail('unknown@test.com')).rejects.toThrow('Unable to identify');
    });

    test('wraps DB errors in friendly message (system error path)', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      await expect(mod.getPositionFromEmail('asm@test.com')).rejects.toThrow(
        'Database connection error while retrieving user information. Please try again later.'
      );
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error getting position codes - system error',
        expect.any(Object)
      );
    });
  });

  // -----------------------------------------------------------------
  // getHierarchyContextForFilters
  // -----------------------------------------------------------------
  describe('getHierarchyContextForFilters', () => {
    test('returns ADMIN role with empty whereClause when knownRole is ADMIN', async () => {
      const mod = await importService();
      const result = await mod.getHierarchyContextForFilters('admin@test.com', 'ADMIN');
      expect(result).toEqual({ role: 'ADMIN', whereClause: {} });
    });

    test('ADMIN with monthFilter returns timeKeyWhere as whereClause', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'mocked' });
      const result = await mod.getHierarchyContextForFilters('admin@test.com', 'ADMIN', 'current_month');
      expect(result.whereClause).toEqual({ time_key: 'mocked' });
    });

    test('non-admin PSR role: returns scoped whereClause with emp_position_code', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        psr_email_id: 'psr@test.com', emp_position_code: 99,
        asm_email_id: null, rsm_email_id: null, sm_email_id: null,
        nsm_email_id: null, dh_email_id: null, vh_email_id: null, ih_email_id: null,
      });
      const result = await mod.getHierarchyContextForFilters('psr@test.com');
      expect(result.role).toBe('PSR');
      expect(result.whereClause).toMatchObject({ emp_position_code: 99 });
    });

    test('NSM role: returns empty whereClause (wide-scope)', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        nsm_email_id: 'nsm@test.com', nsm_alignment_id: 4,
        psr_email_id: null, asm_email_id: null, rsm_email_id: null,
        sm_email_id: null, dh_email_id: null, vh_email_id: null, ih_email_id: null,
      });
      const result = await mod.getHierarchyContextForFilters('nsm@test.com');
      expect(result.role).toBe('NSM');
      expect(result.whereClause).toEqual({});
    });

    test('ASM role with monthFilter: whereClause includes time filter', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'mocked' });
      pchierarchyFindOneMock.mockResolvedValueOnce({
        asm_email_id: 'asm@test.com', asm_alignment_id: 50,
        psr_email_id: null, rsm_email_id: null, sm_email_id: null,
        nsm_email_id: null, dh_email_id: null, vh_email_id: null, ih_email_id: null,
      });
      const result = await mod.getHierarchyContextForFilters('asm@test.com', null, 'current_month');
      expect(result.role).toBe('ASM');
      expect(result.whereClause).toBeDefined();
    });

    test('NSM role with monthFilter: whereClause is just timeKeyWhere (no scope)', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'mocked' });
      pchierarchyFindOneMock.mockResolvedValueOnce({
        nsm_email_id: 'nsm@test.com',
        psr_email_id: null, asm_email_id: null, rsm_email_id: null,
        sm_email_id: null, dh_email_id: null, vh_email_id: null, ih_email_id: null,
      });
      const result = await mod.getHierarchyContextForFilters('nsm@test.com', null, 'current_month');
      expect(result.whereClause).toEqual({ time_key: 'mocked' });
    });

    test('throws when user not found', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce(null);
      await expect(mod.getHierarchyContextForFilters('nobody@test.com')).rejects.toThrow('not found');
    });

    test('throws when role cannot be determined', async () => {
      const mod = await importService();
      pchierarchyFindOneMock.mockResolvedValueOnce({
        psr_email_id: null, asm_email_id: null, rsm_email_id: null,
        sm_email_id: null, nsm_email_id: null, dh_email_id: null,
        vh_email_id: null, ih_email_id: null,
      });
      await expect(mod.getHierarchyContextForFilters('unknown@test.com')).rejects.toThrow('Unable to identify');
    });
  });

  // -----------------------------------------------------------------
  // getRoleAndScopeForFilters
  // -----------------------------------------------------------------
  describe('getRoleAndScopeForFilters', () => {
    test('returns ADMIN role with empty whereClause when user is admin (no monthFilter)', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce({ email: 'admin@test.com', status: true });

      const result = await mod.getRoleAndScopeForFilters('admin@test.com');
      expect(result.role).toBe('ADMIN');
      expect(result.whereClause).toEqual({});
    });

    test('returns ADMIN role with timeKeyWhere when user is admin with monthFilter', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce({ email: 'admin@test.com', status: true });
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'mocked' });

      const result = await mod.getRoleAndScopeForFilters('admin@test.com', 'current_month');
      expect(result.role).toBe('ADMIN');
      expect(result.whereClause).toEqual({ time_key: 'mocked' });
    });

    test('delegates to getHierarchyContextForFilters when not admin', async () => {
      const mod = await importService();
      adminFindOneMock.mockResolvedValueOnce(null);
      pchierarchyFindOneMock.mockResolvedValueOnce({
        rsm_email_id: 'rsm@test.com', rsm_alignment_id: 10,
        psr_email_id: null, asm_email_id: null, sm_email_id: null,
        nsm_email_id: null, dh_email_id: null, vh_email_id: null, ih_email_id: null,
      });

      const result = await mod.getRoleAndScopeForFilters('rsm@test.com');
      expect(result.role).toBe('RSM');
    });
  });

  // -----------------------------------------------------------------
  // getDivisionsFromHierarchyByEmail
  // -----------------------------------------------------------------
  describe('getDivisionsFromHierarchyByEmail', () => {
    test('returns [] for empty/null/whitespace email', async () => {
      const mod = await importService();
      expect(await mod.getDivisionsFromHierarchyByEmail('')).toEqual([]);
      expect(await mod.getDivisionsFromHierarchyByEmail(null)).toEqual([]);
      expect(await mod.getDivisionsFromHierarchyByEmail('   ')).toEqual([]);
    });

    test('returns unique lowercased division values from hierarchy rows', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        { division_code: 'D1', asm_division_code: 'AD1', rsm_division_code: null },
        { division_code: 'D1', asm_division_code: 'AD2', rsm_division_code: 'RD1' },
      ]);

      const result = await mod.getDivisionsFromHierarchyByEmail('user@test.com');
      expect(result).toContain('d1');
      expect(result).toContain('ad1');
      expect(result).toContain('ad2');
      expect(result).toContain('rd1');
      expect(result.filter((v) => v === 'd1')).toHaveLength(1);
    });

    test('ignores null/empty/whitespace-only division fields', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        { division_code: null, asm_division_code: '', rsm_division_code: '  ' },
      ]);

      const result = await mod.getDivisionsFromHierarchyByEmail('user@test.com');
      expect(result).toEqual([]);
    });

    test('with monthFilter: BUILD_TIME_KEY_MONTH_FILTER called', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: 'mocked' });
      pchierarchyFindAllMock.mockResolvedValueOnce([]);

      await mod.getDivisionsFromHierarchyByEmail('user@test.com', 'current_month');
      expect(BUILD_TIME_KEY_MONTH_FILTERMock).toHaveBeenCalledWith('current_month');
    });
  });

  // -----------------------------------------------------------------
  // getAstraReportList
  // -----------------------------------------------------------------
  describe('getAstraReportList', () => {
    test('ADMIN: fetches rsmData, ASMData, TMData from all three MVs', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 2 }]);
        if (sql && sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ id: 1 }, { id: 2 }]);
        if (sql && sql.includes('mv_asm_astra_report')) return Promise.resolve([{ id: 3 }]);
        if (sql && sql.includes('mv_tm_astra_report')) return Promise.resolve([{ id: 4 }, { id: 5 }]);
        return Promise.resolve([]);
      });

      const result = await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, {});

      expect(result.data.rsmData).toEqual({ rows: [{ id: 1 }, { id: 2 }], count: 2 });
      expect(result.data.ASMData).toEqual({ rows: [{ id: 3 }], count: 2 });
      expect(result.data.TMData).toEqual({ rows: [{ id: 4 }, { id: 5 }], count: 2 });
    });

    test('applies month filter when monthFilter provided', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({ time_key: { between: ['2024-01-01', '2024-01-31'] } });

      await mod.getAstraReportList('admin@test.com', 'current_month', 'ADMIN', {}, {});

      expect(BUILD_TIME_KEY_MONTH_FILTERMock).toHaveBeenCalledWith('current_month');
    });

    test('SM role fetches all three MVs', async () => {
      const mod = await importService();
      const hierarchy = { smPositionCodes: [1], rsmPositionCodes: [10, 11], asmPositionCodes: [100], tmPositionCodes: [1000] };
      await mod.getAstraReportList('sm@test.com', null, 'SM', hierarchy, {});
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBeGreaterThanOrEqual(3);
    });

    test('RSM role fetches all three MVs', async () => {
      const mod = await importService();
      await mod.getAstraReportList('rsm@test.com', null, 'RSM', { rsmPositionCodes: [1] }, {});
      expect(queryMock).toHaveBeenCalled();
    });

    test('ASM role: only ASMData and TMData (no rsmData)', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      const result = await mod.getAstraReportList('asm@test.com', null, 'ASM', { asmPositionCodes: [1], tmPositionCodes: [2] }, {});
      expect(result.data.ASMData).toBeDefined();
      expect(result.data.TMData).toBeDefined();
      expect(result.data.rsmData).toBeUndefined();
    });

    test('TM role: only TMData', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      const result = await mod.getAstraReportList('tm@test.com', null, 'TM', { tmPositionCodes: [1] }, {});
      expect(result.data.TMData).toBeDefined();
      expect(result.data.rsmData).toBeUndefined();
      expect(result.data.ASMData).toBeUndefined();
    });

    test('PSR role: only TMData', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      const result = await mod.getAstraReportList('psr@test.com', null, 'PSR', { tmPositionCodes: [1] }, {});
      expect(result.data.TMData).toBeDefined();
      expect(result.data.rsmData).toBeUndefined();
    });

    test('applies division and cluster filters', async () => {
      const mod = await importService();
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { division: ['D1'], cluster: ['C1'] });
      expect(queryMock).toHaveBeenCalled();
    });

    test('division filter: SQL uses LOWER(CAST(division_code)) OR division_name', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { division: ['North', 'DIV001'] });
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && typeof c[0] === 'string' && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBeGreaterThan(0);
      const sql = dataCalls[0][0];
      expect(sql).toMatch(/division_code/);
      expect(sql).toMatch(/division_name/);
      expect(sql).toMatch(/\sOR\s/i);
      expect(sql).toMatch(/LOWER\s*\(\s*CAST/i);
    });

    test('builds lowercased replacements for division and cluster', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { division: ['DIV-A', 'North Region'], cluster: ['ClusterOne'] });
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && typeof c[0] === 'string' && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBeGreaterThan(0);
      const replacements = dataCalls[0][1]?.replacements || {};
      expect(replacements.__division_vals_1).toEqual(['div-a', 'north region']);
      expect(replacements.__division_vals_2).toEqual(['div-a', 'north region']);
      expect(replacements.vertical).toEqual(['clusterone']);
    });

    test('position filters use LOWER(CAST(... AS TEXT))', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { asm: [100, 200], division: ['D1'] });
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && typeof c[0] === 'string' && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBeGreaterThan(0);
      expect(dataCalls[0][0]).toMatch(/LOWER\s*\(\s*CAST\s*\(\s*"[\w_]+"\s+AS\s+TEXT\s*\)\s*\)/);
    });

    test('throws and logs on DB error', async () => {
      const mod = await importService();
      queryMock.mockRejectedValueOnce(new Error('DB error'));
      await expect(mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, {})).rejects.toThrow('DB error');
      expect(loggerErrorMock).toHaveBeenCalledWith('Get astra reports error:', expect.any(Error));
    });

    test('SM role: rsm_mv uses rsm_position_id', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('sm@test.com', null, 'SM', {
        smPositionCodes: [50108080], rsmPositionCodes: [40007517, 40007480],
        asmPositionCodes: [40006433, 40001199], tmPositionCodes: [50113565, 41020930],
      }, {});
      const rsmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_rsm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(rsmCalls.length).toBeGreaterThan(0);
      expect(rsmCalls[0][1]?.replacements?.rsm_position_id).toBeDefined();
    });

    test('RSM role: rsm_mv uses only rsm_position_id (no asm/tm filters)', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('rsm@test.com', null, 'RSM', {
        rsmPositionCodes: [100], asmPositionCodes: [200], tmPositionCodes: [300],
      }, {});
      const rsmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_rsm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(rsmCalls.length).toBeGreaterThan(0);
      const r = rsmCalls[0][1]?.replacements || {};
      expect(r.rsm_position_id).toEqual(['100']);
      expect(r.asm_position_id).toBeUndefined();
      expect(r.tm_position_id).toBeUndefined();
    });

    test('SM role: asm_mv uses asm_position_id', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('sm@test.com', null, 'SM', {
        smPositionCodes: [50108080], rsmPositionCodes: [40007517],
        asmPositionCodes: [40006433, 40001199], tmPositionCodes: [50113565, 41020930],
      }, {});
      const asmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_asm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(asmCalls.length).toBeGreaterThan(0);
      expect(asmCalls[0][1]?.replacements?.asm_position_id).toBeDefined();
    });

    test('SM role: tm_mv uses tm_position_id', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('sm@test.com', null, 'SM', {
        smPositionCodes: [50108080], rsmPositionCodes: [40007517],
        asmPositionCodes: [40006433], tmPositionCodes: [50113565, 41020930],
      }, {});
      const tmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_tm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(tmCalls.length).toBeGreaterThan(0);
      expect(tmCalls[0][1]?.replacements?.tm_position_id).toBeDefined();
    });

    test('ASM role: only asm and tm MVs, asm_position_id and tm_position_id in replacements', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('asm@test.com', null, 'ASM', { asmPositionCodes: [50], tmPositionCodes: [60] }, {});
      const rsmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_rsm_astra_report') && !c[0].includes('COUNT(*)'));
      const asmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_asm_astra_report') && !c[0].includes('COUNT(*)'));
      const tmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_tm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(rsmCalls.length).toBe(0);
      expect(asmCalls.length).toBeGreaterThan(0);
      expect(tmCalls.length).toBeGreaterThan(0);
      expect(asmCalls[0][1]?.replacements?.asm_position_id).toBeDefined();
      expect(tmCalls[0][1]?.replacements?.tm_position_id).toBeDefined();
    });

    test('TM/PSR role: only tm MV with tm_position_id', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('tm@test.com', null, 'TM', { tmPositionCodes: [50113565, 41020930] }, {});
      const tmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_tm_astra_report') && !c[0].includes('COUNT(*)'));
      const rsmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_rsm_astra_report') && !c[0].includes('COUNT(*)'));
      const asmCalls = queryMock.mock.calls.filter((c) => c[0]?.includes('mv_asm_astra_report') && !c[0].includes('COUNT(*)'));
      expect(tmCalls.length).toBeGreaterThan(0);
      expect(rsmCalls.length).toBe(0);
      expect(asmCalls.length).toBe(0);
      expect(tmCalls[0][1]?.replacements?.tm_position_id).toBeDefined();
    });

    test('ADMIN with request-level position filters: all MVs get appropriate position ids', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { rsm: [10], asm: [20], tm: [30] });
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBe(3);
      const all = dataCalls.map((c) => c[1]?.replacements || {});
      expect(all.some((r) => r.rsm_position_id != null)).toBe(true);
      expect(all.some((r) => r.asm_position_id != null)).toBe(true);
      expect(all.some((r) => r.tm_position_id != null)).toBe(true);
    });

    test('reverse hierarchy with tm filter: PCHierarchy.findAll called and all MVs get derived ids', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          emp_position_code: 30, asm_alignment_id: 20, rsm_alignment_id: 10,
          sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
        },
      ]);
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { tm: [30] });
      expect(pchierarchyFindAllMock).toHaveBeenCalled();
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBe(3);
      const all = dataCalls.map((c) => c[1]?.replacements || {});
      expect(all.some((r) => r.tm_position_id != null)).toBe(true);
      expect(all.some((r) => r.asm_position_id != null)).toBe(true);
      expect(all.some((r) => r.rsm_position_id != null)).toBe(true);
    });

    test('reverse hierarchy with asm filter: asm_position_id derived', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          emp_position_code: 101, asm_alignment_id: 20, rsm_alignment_id: 10,
          sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
        },
        {
          emp_position_code: 102, asm_alignment_id: 20, rsm_alignment_id: 10,
          sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
        },
      ]);
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { asm: [20] });
      expect(pchierarchyFindAllMock).toHaveBeenCalled();
      const all = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)')).map((c) => c[1]?.replacements || {});
      expect(all.some((r) => r.asm_position_id != null)).toBe(true);
    });

    test('reverse hierarchy with rsm filter: rsm_position_id derived', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          emp_position_code: 50, asm_alignment_id: 20, rsm_alignment_id: 10,
          sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
        },
      ]);
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { rsm: [10] });
      const all = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)')).map((c) => c[1]?.replacements || {});
      expect(all.some((r) => r.rsm_position_id != null)).toBe(true);
    });

    test('reverse hierarchy with sm filter: PCHierarchy.findAll called', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        {
          emp_position_code: 50, asm_alignment_id: 20, rsm_alignment_id: 10,
          sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
        },
      ]);
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { sm: [5] });
      expect(pchierarchyFindAllMock).toHaveBeenCalled();
    });

    test('reverse hierarchy with nsm/dh/vh/ih filters: PCHierarchy.findAll called', async () => {
      for (const filterKey of ['nsm', 'dh', 'vh', 'ih']) {
        const mod = await importService();
        pchierarchyFindAllMock.mockResolvedValueOnce([
          {
            emp_position_code: 50, asm_alignment_id: 20, rsm_alignment_id: 10,
            sm_alignment_id: 5, nsm_alignment_id: 4, dh_alignment_id: 3, vh_alignment_id: 2, ih_alignment_id: 1,
          },
        ]);
        queryMock.mockImplementation((sql) => {
          if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
          return Promise.resolve([]);
        });
        await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { [filterKey]: [1] });
        expect(pchierarchyFindAllMock).toHaveBeenCalled();
      }
    });

    test('reverse hierarchy with empty rows: 1=0 in WHERE', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([]);
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, { tm: [999] });
      const dataCalls = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)'));
      expect(dataCalls.length).toBeGreaterThan(0);
      expect(dataCalls.some((c) => c[0].includes('1 = 0'))).toBe(true);
    });

    test('PCHierarchy.findAll NOT called when no hierarchy filters', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockClear();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('admin@test.com', null, 'ADMIN', {}, {});
      expect(pchierarchyFindAllMock).not.toHaveBeenCalled();
    });

    test.each([
      ['ADMIN', {}, { rsm: [10], asm: [20], tm: [30] }],
      ['IH', { ihPositionCodes: [1], vhPositionCodes: [2], dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['VH', { vhPositionCodes: [2], dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['DH', { dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['NSM', { nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
    ])(
      '%s role: all MVs receive position filters',
      async (role, hierarchy, requestFilters) => {
        const mod = await importService();
        queryMock.mockImplementation((sql) => {
          if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
          return Promise.resolve([]);
        });
        await mod.getAstraReportList('user@test.com', null, role, hierarchy, requestFilters);
        const dataCalls = queryMock.mock.calls.filter((c) => c[0] && !c[0].includes('COUNT(*)'));
        expect(dataCalls.length).toBe(3);
        const allR = dataCalls.map((c) => c[1]?.replacements || {});
        expect(allR.some((r) => r.rsm_position_id != null)).toBe(true);
        expect(allR.some((r) => r.asm_position_id != null)).toBe(true);
        expect(allR.some((r) => r.tm_position_id != null)).toBe(true);
      }
    );

    test('non-admin with request filter: intersection with hierarchy applied', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (sql && sql.includes('COUNT(*)')) return Promise.resolve([{ count: 0 }]);
        return Promise.resolve([]);
      });
      await mod.getAstraReportList('rsm@test.com', null, 'RSM',
        { rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] },
        { asm: [20] }
      );
      expect(queryMock).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------
  // getAstraReportRecordCount
  // -----------------------------------------------------------------
  describe('getAstraReportRecordCount', () => {
    test.each([
      ['ADMIN', {}, {}],
      ['IH', { ihPositionCodes: [1], vhPositionCodes: [2], dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['VH', { vhPositionCodes: [2], dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['DH', { dhPositionCodes: [3], nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
      ['NSM', { nsmPositionCodes: [4], smPositionCodes: [5], rsmPositionCodes: [10], asmPositionCodes: [20], tmPositionCodes: [30] }, {}],
    ])(
      '%s role returns sum of counts from all three MVs',
      async (role, hierarchy, requestFilters) => {
        const mod = await importService();
        queryMock.mockImplementation((sql) => {
          if (!sql || !sql.includes('COUNT(*)')) return Promise.resolve([]);
          if (sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ count: 5 }]);
          if (sql.includes('mv_asm_astra_report')) return Promise.resolve([{ count: 3 }]);
          if (sql.includes('mv_tm_astra_report')) return Promise.resolve([{ count: 10 }]);
          return Promise.resolve([{ count: 0 }]);
        });
        const result = await mod.getAstraReportRecordCount('user@test.com', null, role, hierarchy, requestFilters);
        expect(result).toBe(18);
      }
    );

    test('SM role: sums rsm + asm + tm counts', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (!sql || !sql.includes('COUNT(*)')) return Promise.resolve([]);
        if (sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ count: 3 }]);
        if (sql.includes('mv_asm_astra_report')) return Promise.resolve([{ count: 5 }]);
        if (sql.includes('mv_tm_astra_report')) return Promise.resolve([{ count: 7 }]);
        return Promise.resolve([{ count: 0 }]);
      });
      const result = await mod.getAstraReportRecordCount('sm@test.com', null, 'SM',
        { smPositionCodes: [1], rsmPositionCodes: [10, 11], asmPositionCodes: [20], tmPositionCodes: [30] }, {});
      expect(result).toBe(15);
    });

    test('RSM role: sums rsm + asm + tm counts', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (!sql || !sql.includes('COUNT(*)')) return Promise.resolve([]);
        if (sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ count: 2 }]);
        if (sql.includes('mv_asm_astra_report')) return Promise.resolve([{ count: 4 }]);
        if (sql.includes('mv_tm_astra_report')) return Promise.resolve([{ count: 6 }]);
        return Promise.resolve([{ count: 0 }]);
      });
      const result = await mod.getAstraReportRecordCount('rsm@test.com', null, 'RSM', { rsmPositionCodes: [1] }, {});
      expect(result).toBe(12);
    });

    test('ASM role: sums asm + tm counts only', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (!sql || !sql.includes('COUNT(*)')) return Promise.resolve([]);
        if (sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ count: 1 }]);
        if (sql.includes('mv_asm_astra_report')) return Promise.resolve([{ count: 7 }]);
        if (sql.includes('mv_tm_astra_report')) return Promise.resolve([{ count: 8 }]);
        return Promise.resolve([{ count: 0 }]);
      });
      const result = await mod.getAstraReportRecordCount('asm@test.com', null, 'ASM', { asmPositionCodes: [1], tmPositionCodes: [2] }, {});
      expect(result).toBe(15);
    });

    test('TM role: returns only tm count', async () => {
      const mod = await importService();
      queryMock.mockImplementation((sql) => {
        if (!sql || !sql.includes('COUNT(*)')) return Promise.resolve([]);
        if (sql.includes('mv_rsm_astra_report')) return Promise.resolve([{ count: 5 }]);
        if (sql.includes('mv_asm_astra_report')) return Promise.resolve([{ count: 10 }]);
        if (sql.includes('mv_tm_astra_report')) return Promise.resolve([{ count: 25 }]);
        return Promise.resolve([{ count: 0 }]);
      });
      const result = await mod.getAstraReportRecordCount('tm@test.com', null, 'TM', { tmPositionCodes: [1] }, {});
      expect(result).toBe(25);
    });

    test('throws and logs on DB error', async () => {
      const mod = await importService();
      queryMock.mockRejectedValueOnce(new Error('Count failed'));
      await expect(mod.getAstraReportRecordCount('admin@test.com', null, 'ADMIN', {}, {})).rejects.toThrow('Count failed');
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Get astra report record count error:',
        expect.objectContaining({ email: 'admin@test.com', error: 'Count failed' })
      );
    });
  });

  // -----------------------------------------------------------------
  // getAstraSfeKeys
  // -----------------------------------------------------------------
  describe('getAstraSfeKeys', () => {
    test('returns KPIs filtered to those existing in astra_report', async () => {
      const mod = await importService();
      const keys = [
        { sfe_business_kpi: 'k1', tech_kpi_name: 't1', kpi_category: 'cat', kpi_category_order: 1, kpi_order: 1, role: 'TM', kpi_format: 'number' },
      ];
      queryMock.mockResolvedValueOnce(keys).mockResolvedValueOnce([{ tech_kpi_name: 't1' }]);
      const result = await mod.getAstraSfeKeys();
      expect(result.data).toEqual(keys);
      expect(queryMock).toHaveBeenCalledWith(
        expect.stringContaining('vw_astra_chrt_division_kpi_mstr_data'),
        expect.objectContaining({ type: 'SELECT' })
      );
    });

    test('filters out KPIs not in astra_report', async () => {
      const mod = await importService();
      queryMock
        .mockResolvedValueOnce([
          { tech_kpi_name: 't1', sfe_business_kpi: 'k1', kpi_category: 'c', kpi_category_order: 1, kpi_order: 1, role: 'ASM', kpi_format: 'INT' },
          { tech_kpi_name: 't2', sfe_business_kpi: 'k2', kpi_category: 'c', kpi_category_order: 1, kpi_order: 2, role: 'ASM', kpi_format: 'INT' },
        ])
        .mockResolvedValueOnce([{ tech_kpi_name: 't1' }]);
      const result = await mod.getAstraSfeKeys();
      expect(result.data).toHaveLength(1);
      expect(result.data[0].tech_kpi_name).toBe('t1');
    });

    test('returns empty array when allowedKpiSet is empty (no matching kpis in astra_report)', async () => {
      const mod = await importService();
      queryMock
        .mockResolvedValueOnce([
          { tech_kpi_name: 't1', sfe_business_kpi: 'k1', kpi_category: 'c', kpi_category_order: 1, kpi_order: 1, role: 'TM', kpi_format: 'INT' },
        ])
        .mockResolvedValueOnce([]);
      const result = await mod.getAstraSfeKeys();
      expect(result.data).toEqual([]);
    });

    test('applies month filter: adds time_key BETWEEN to SQL and replacements', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({
        time_key: { [Op.between]: ['2024-01-01', '2024-01-31'] },
      });
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys({ month: '2024-01' });
      expect(BUILD_TIME_KEY_MONTH_FILTERMock).toHaveBeenCalledWith('2024-01');
      const [sql, options] = queryMock.mock.calls[0];
      expect(sql).toMatch(/time_key\s+BETWEEN/);
      expect(options.replacements).toMatchObject({ time_key_start: '2024-01-01', time_key_end: '2024-01-31' });
    });

    test('MONTH (uppercase) key also triggers month filter', async () => {
      const mod = await importService();
      BUILD_TIME_KEY_MONTH_FILTERMock.mockReturnValue({
        time_key: { [Op.between]: ['2024-02-01', '2024-02-29'] },
      });
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys({ MONTH: '2024-02' });
      expect(BUILD_TIME_KEY_MONTH_FILTERMock).toHaveBeenCalledWith('2024-02');
    });

    test('explicit division filter: adds division WHERE with lowercased values', async () => {
      const mod = await importService();
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys({ division: ['North', 'DIV001'] });
      const [sql, options] = queryMock.mock.calls[0];
      expect(sql).toMatch(/division_code|division_name/);
      expect(options.replacements.division_vals_1).toEqual(['north', 'div001']);
      expect(options.replacements.division_vals_2).toEqual(['north', 'div001']);
    });

    test('ADMIN with no division: no division WHERE added', async () => {
      const mod = await importService();
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys({ role: 'ADMIN', email: 'admin@test.com' });
      const [, options] = queryMock.mock.calls[0];
      expect(options.replacements.division_vals_1).toBeUndefined();
    });

    test('non-ADMIN with email and no division: derives divisions from hierarchy', async () => {
      const mod = await importService();
      pchierarchyFindAllMock.mockResolvedValueOnce([
        { division_code: 'd1', asm_division_code: null, rsm_division_code: null },
        { division_code: 'd2', asm_division_code: null, rsm_division_code: null },
      ]);
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys({ email: 'user@test.com', role: 'ASM' });
      expect(pchierarchyFindAllMock).toHaveBeenCalled();
      const [sql, options] = queryMock.mock.calls[0];
      expect(options.replacements.division_vals_1).toEqual(['d1', 'd2']);
    });

    test('throws and logs on query error', async () => {
      const mod = await importService();
      queryMock.mockRejectedValueOnce(new Error('Query failed'));
      await expect(mod.getAstraSfeKeys()).rejects.toThrow('Query failed');
      expect(loggerErrorMock).toHaveBeenCalledWith('Get astra sfe keys error:', expect.any(Error));
    });

    test('uses excluded division codes from getExcludedDivisionCodes', async () => {
      const mod = await importService();
      getExcludedDivisionCodesMock.mockResolvedValueOnce(['EX1', 'EX2']);
      buildDivisionExclusionSqlMock.mockReturnValueOnce(" AND division_code NOT IN ('EX1','EX2')");
      queryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await mod.getAstraSfeKeys();
      expect(getExcludedDivisionCodesMock).toHaveBeenCalled();
      expect(buildDivisionExclusionSqlMock).toHaveBeenCalledWith(['EX1', 'EX2'], 'division_code');
      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain("AND division_code NOT IN ('EX1','EX2')");
    });
  });
});