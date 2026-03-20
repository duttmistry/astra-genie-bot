import { jest } from '@jest/globals';

const UTIL_PATH = '../../../src/utils/hierarchy-filters.util.js';

describe('hierarchy-filters.util getHierarchyFilterOptions', () => {
  let pulseFindAllMock;
  let astraReportFindAllMock;
  let getAdminPositionFromEmailMock;
  let getHierarchyContextForFiltersMock;
  let loggerWarnMock;
  let fnMock;
  let colMock;
  let opNeSymbol;

  const pcHierarchyRawAttributes = {
    ih_alignment_id: { field: 'IH_ALIGNMENT_ID' },
    ih_emp_name: { field: 'IH_EMP_NAME' },
    ih_email_id: { field: 'IH_EMAIL_ID' },
    vh_alignment_id: { field: 'VH_ALIGNMENT_ID' },
    vh_emp_name: { field: 'VH_EMP_NAME' },
    vh_email_id: { field: 'VH_EMAIL_ID' },
    dh_alignment_id: { field: 'DH_ALIGNMENT_ID' },
    dh_emp_name: { field: 'DH_EMP_NAME' },
    dh_email_id: { field: 'DH_EMAIL_ID' },
    nsm_alignment_id: { field: 'NSM_ALIGNMENT_ID' },
    nsm_emp_name: { field: 'NSM_EMP_NAME' },
    nsm_email_id: { field: 'NSM_EMAIL_ID' },
    sm_alignment_id: { field: 'SM_ALIGNMENT_ID' },
    sm_emp_name: { field: 'SM_EMP_NAME' },
    sm_email_id: { field: 'SM_EMAIL_ID' },
    asm_alignment_id: { field: 'ASM_ALIGNMENT_ID' },
    asm_emp_name: { field: 'ASM_EMP_NAME' },
    asm_email_id: { field: 'ASM_EMAIL_ID' },
    rsm_alignment_id: { field: 'RSM_ALIGNMENT_ID' },
    rsm_emp_name: { field: 'RSM_EMP_NAME' },
    rsm_email_id: { field: 'RSM_EMAIL_ID' },
    emp_position_code: { field: 'EMP_POSITION_CODE' },
    employee_name: { field: 'EMPLOYEE_NAME' },
    psr_email_id: { field: 'PSR_EMAIL_ID' },
    emp_division: { field: 'EMP_DIVISION' },
    division_code: { field: 'DIVISION_CODE' },
  };

  const importUtil = async () => {
    jest.resetModules();

    pulseFindAllMock = jest.fn();
    astraReportFindAllMock = jest.fn();
    getAdminPositionFromEmailMock = jest.fn();
    getHierarchyContextForFiltersMock = jest.fn();
    loggerWarnMock = jest.fn();
    fnMock = jest.fn((fnName, arg) => ({ fnName, arg }));
    colMock = jest.fn((column) => ({ column }));
    opNeSymbol = Symbol('ne');

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        PCHierarchy: {
          findAll: pulseFindAllMock,
          rawAttributes: pcHierarchyRawAttributes,
        },
        AstraReport: {
          findAll: astraReportFindAllMock,
        },
        Sequelize: {
          Op: { ne: opNeSymbol },
        },
        sequelize: {
          fn: fnMock,
          col: colMock,
        },
      },
    }));

    jest.unstable_mockModule(
      '../../../src/modules/reports/services/astra-report.service.js',
      () => ({
        getAdminPositionFromEmail: getAdminPositionFromEmailMock,
        getHierarchyContextForFilters: getHierarchyContextForFiltersMock,
      })
    );

    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: jest.fn(),
        error: jest.fn(),
        warn: loggerWarnMock,
      },
    }));

    const mod = await import(UTIL_PATH);
    return mod;
  };

  test('returns empty object for missing/invalid email without calling services', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    await expect(getHierarchyFilterOptions('')).resolves.toEqual({});
    await expect(getHierarchyFilterOptions('   ')).resolves.toEqual({});
    await expect(getHierarchyFilterOptions(null)).resolves.toEqual({});
    await expect(getHierarchyFilterOptions(undefined)).resolves.toEqual({});

    expect(getAdminPositionFromEmailMock).not.toHaveBeenCalled();
    expect(getHierarchyContextForFiltersMock).not.toHaveBeenCalled();
  });

  test('returns empty object and logs when hierarchy context resolution fails', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockRejectedValueOnce(new Error('lookup failed'));

    const result = await getHierarchyFilterOptions('user@example.com');

    expect(result).toEqual({});
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Hierarchy filter options skipped (user not in hierarchy or error)',
      expect.objectContaining({
        email: 'user@example.com',
        error: 'lookup failed',
      })
    );
  });

  test('ADMIN role returns all hierarchy levels with division and cluster options', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'ADMIN' });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'ADMIN',
    });

    const pulseRows = [
      {
        sm_alignment_id: 1,
        sm_emp_name: 'SM One',
        sm_email_id: 'sm1@example.com',
        asm_alignment_id: 10,
        asm_emp_name: 'ASM One',
        asm_email_id: 'asm1@example.com',
        rsm_alignment_id: 100,
        rsm_emp_name: 'RSM One',
        rsm_email_id: 'rsm1@example.com',
        emp_position_code: 1000,
        employee_name: 'TM One',
        psr_email_id: 'tm1@example.com',
        emp_division: 'Division A',
        division_code: 'D1',
      },
      {
        sm_alignment_id: 1,
        sm_emp_name: 'SM One Duplicate',
        sm_email_id: 'sm1@example.com',
        asm_alignment_id: 11,
        asm_emp_name: 'ASM Two',
        asm_email_id: 'asm2@example.com',
        rsm_alignment_id: 101,
        rsm_emp_name: 'RSM Two',
        rsm_email_id: 'rsm2@example.com',
        emp_position_code: 1001,
        employee_name: 'TM Two',
        psr_email_id: 'tm2@example.com',
        emp_division: 'Division B',
        division_code: 'D2',
      },
    ];

    pulseFindAllMock.mockResolvedValueOnce(pulseRows);

    const clusterRows = [{ vertical: 'Acute' }, { vertical: 'Chronic' }, { vertical: 'Acute' }];
    astraReportFindAllMock.mockResolvedValueOnce(clusterRows);

    const result = await getHierarchyFilterOptions('admin@example.com');

    // ADMIN should include all hierarchy keys
    expect(result.sm).toBeDefined();
    expect(result.asm).toBeDefined();
    expect(result.rsm).toBeDefined();
    expect(result.tm).toBeDefined();

    // All lists should start with the "All" option
    expect(result.sm[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );
    expect(result.asm[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );
    expect(result.rsm[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );
    expect(result.tm[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );
    expect(result.division[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );
    expect(result.cluster[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );

    // Division options: two real divisions after ALL
    expect(result.division).toHaveLength(3);
    expect(result.division[1]).toEqual({
      filter_option_key: 'D1',
      filter_option_title: 'Division A',
    });
    expect(result.division[2]).toEqual({
      filter_option_key: 'D2',
      filter_option_title: 'Division B',
    });

    // Cluster options deduped
    const clusterKeys = result.cluster.map((c) => c.filter_option_key);
    expect(clusterKeys).toEqual(['all', 'Acute', 'Chronic']);

    // AstraReport.findAll should be called with vertical != null filter
    expect(astraReportFindAllMock).toHaveBeenCalledWith(
      expect.objectContaining({
        attributes: expect.any(Array),
        where: expect.objectContaining({
          vertical: { [opNeSymbol]: null },
        }),
        raw: true,
      })
    );
  });

  test('ASM role only includes TM hierarchy and uses role-based cluster column', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    // Simulate non-admin where admin lookup returns null but context resolves to ASM
    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: null });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'ASM',
    });

    const pulseRows = [
      {
        asm_alignment_id: 200,
        emp_position_code: 999,
        employee_name: 'TM For ASM',
        psr_email_id: 'tm-asm@example.com',
        emp_division: 'Division B',
        division_code: 'D2',
      },
    ];

    pulseFindAllMock.mockResolvedValueOnce(pulseRows);
    astraReportFindAllMock.mockResolvedValueOnce([{ vertical: 'Acute' }]);

    const result = await getHierarchyFilterOptions('asm@example.com');

    // ASM role: only 'tm' key should be present from hierarchy
    expect(result.sm).toBeUndefined();
    expect(result.asm).toBeUndefined();
    expect(result.rsm).toBeUndefined();
    expect(result.tm).toBeDefined();
    expect(Array.isArray(result.tm)).toBe(true);
    expect(result.tm[0]).toEqual(
      expect.objectContaining({ filter_option_key: 'all', filter_option_title: 'All' })
    );

    // Cluster where condition should include asm_position_id from ROLE_CLUSTER_FILTER_MAP
    expect(astraReportFindAllMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          asm_position_id: 200,
        }),
      })
    );
  });

  test('returns empty object and logs when fetching hierarchy or cluster data fails', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'SM' });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'SM',
    });

    pulseFindAllMock.mockRejectedValueOnce(new Error('DB failure'));

    const result = await getHierarchyFilterOptions('sm@example.com');

    expect(result).toEqual({});
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Error fetching hierarchy filter options',
      expect.objectContaining({
        email: 'sm@example.com',
        error: 'DB failure',
      })
    );
  });

  test('returns _role property with uppercase role for downstream consumers', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'RSM' });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'RSM',
    });

    const pulseRows = [
      {
        asm_alignment_id: 10,
        asm_emp_name: 'ASM One',
        asm_email_id: 'asm1@example.com',
        emp_position_code: 1000,
        employee_name: 'TM One',
        psr_email_id: 'tm1@example.com',
        emp_division: 'Division A',
        division_code: 'D1',
      },
    ];

    pulseFindAllMock.mockResolvedValueOnce(pulseRows);
    astraReportFindAllMock.mockResolvedValueOnce([{ vertical: 'Acute' }]);

    const result = await getHierarchyFilterOptions('rsm@example.com');

    // Verify _role is returned for downstream consumers
    expect(result._role).toBe('RSM');
  });

  test('returns _role as null when role is undefined', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: null });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: undefined,
    });

    const pulseRows = [
      {
        emp_position_code: 1000,
        employee_name: 'TM One',
        psr_email_id: 'tm1@example.com',
        emp_division: 'Division A',
        division_code: 'D1',
      },
    ];

    pulseFindAllMock.mockResolvedValueOnce(pulseRows);
    astraReportFindAllMock.mockResolvedValueOnce([]);

    const result = await getHierarchyFilterOptions('user@example.com');

    expect(result._role).toBeNull();
  });

  test('ADMIN role returns _role as ADMIN', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'ADMIN' });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'ADMIN',
    });

    const pulseRows = [
      {
        sm_alignment_id: 1,
        sm_emp_name: 'SM One',
        sm_email_id: 'sm1@example.com',
        emp_division: 'Division A',
        division_code: 'D1',
      },
      {
        sm_alignment_id: 2,
        sm_emp_name: 'SM Two',
        sm_email_id: 'sm2@example.com',
        emp_division: 'Division B',
        division_code: 'D2',
      },
    ];

    pulseFindAllMock.mockResolvedValueOnce(pulseRows);
    astraReportFindAllMock.mockResolvedValueOnce([{ vertical: 'Acute' }]);

    const result = await getHierarchyFilterOptions('admin@example.com');

    expect(result._role).toBe('ADMIN');
  });

  test('PCHierarchy.findAll receives attributes as DB column + alias (getPCHierarchyField)', async () => {
    const { getHierarchyFilterOptions } = await importUtil();

    getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'ADMIN' });
    getHierarchyContextForFiltersMock.mockResolvedValueOnce({
      whereClause: {},
      role: 'ADMIN',
    });
    pulseFindAllMock.mockResolvedValueOnce([
      {
        rsm_alignment_id: 100,
        rsm_emp_name: 'RSM One',
        rsm_email_id: 'rsm1@example.com',
        division_code: 'D1',
        emp_division: 'Div A',
      },
    ]);
    astraReportFindAllMock.mockResolvedValueOnce([{ vertical: 'Acute' }]);

    await getHierarchyFilterOptions('admin@example.com');

    expect(pulseFindAllMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
        raw: true,
      })
    );
    const call = pulseFindAllMock.mock.calls[0][0];
    expect(Array.isArray(call.attributes)).toBe(true);
    expect(call.attributes.length).toBeGreaterThan(0);
    call.attributes.forEach((pair) => {
      expect(Array.isArray(pair)).toBe(true);
      expect(pair.length).toBe(2);
      expect(pair[0]).toHaveProperty('column');
    });
    expect(colMock).toHaveBeenCalledWith('RSM_ALIGNMENT_ID');
    expect(colMock).toHaveBeenCalledWith('DIVISION_CODE');
  });
});
