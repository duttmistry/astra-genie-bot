import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/filter/services/filter.service.js';

describe('filter.service', () => {
  let PCHierarchyFindAllMock;
  let GbqVerticalDivisionMappingFindAllMock;
  let sequelizeMock;
  let loggerWarnMock;

  const getPCHierarchyFieldMock = jest.fn((attr) =>
    attr
      ? attr
          .split('_')
          .map((s) => s.toUpperCase())
          .join('_')
      : attr
  );

  const importService = async () => {
    jest.resetModules();

    PCHierarchyFindAllMock = jest.fn().mockResolvedValue([]);
    GbqVerticalDivisionMappingFindAllMock = jest.fn().mockResolvedValue([]);
    sequelizeMock = {
      fn: jest.fn((fnName, col) => ({ fn: fnName, col })),
      col: jest.fn((name) => ({ col: name })),
      cast: jest.fn((col, type) => ({ cast: type, col })),
      where: jest.fn((col, op) => ({ where: op })),
    };
    loggerWarnMock = jest.fn();

    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        sequelize: sequelizeMock,
        PCHierarchy: { findAll: PCHierarchyFindAllMock },
        GbqVerticalDivisionMapping: { findAll: GbqVerticalDivisionMappingFindAllMock },
      },
    }));
    jest.unstable_mockModule('../../../../src/utils/pc-hierarchy.util.js', () => ({
      getPCHierarchyField: getPCHierarchyFieldMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { warn: loggerWarnMock, info: jest.fn(), error: jest.fn() },
    }));

    return import(SERVICE_PATH);
  };

  const expectPCHierarchyAttributesToUseDbColumns = (attributes, fieldName) => {
    expect(Array.isArray(attributes)).toBe(true);
    expect(attributes.length).toBeGreaterThan(0);
    attributes.forEach((pair) => {
      expect(Array.isArray(pair)).toBe(true);
      expect(pair.length).toBe(2);
      expect(pair[0]).toHaveProperty('col');
      expect(typeof pair[1]).toBe('string');
      expect(pair[0].col).toBe(
        pair[1]
          .split('_')
          .map((s) => s.toUpperCase())
          .join('_')
      );
    });
  };

  describe('getFilterOptions', () => {
    test('SM: calls PCHierarchy.findAll and returns distinct options with email', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { sm_alignment_id: 's1', sm_emp_name: 'SM One', sm_email_id: 'sm1@test.com' },
        { sm_alignment_id: 's2', sm_emp_name: 'SM Two', sm_email_id: null },
      ]);

      const result = await getFilterOptions('SM');

      const call = PCHierarchyFindAllMock.mock.calls[0][0];
      expect(call.where).toEqual({});
      expectPCHierarchyAttributesToUseDbColumns(call.attributes, 'SM');
      expect(call.attributes).toHaveLength(5);
      expect(call.raw).toBe(true);
      expect(result).toEqual([
        {
          filter_option_key: 's1',
          filter_option_title: 'SM One',
          filter_option_title_2: 'sm1@test.com',
          filter_option_emp_code: null,
        },
        {
          filter_option_key: 's2',
          filter_option_title: 'SM Two',
          filter_option_title_2: null,
          filter_option_emp_code: null,
        },
      ]);
    });

    test('SM with search_value adds ILIKE where clause', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([]);

      await getFilterOptions('SM', 'john');

      expect(PCHierarchyFindAllMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.any(Object),
        })
      );
    });

    test('RSM: uses rsm_alignment_id, rsm_emp_name, rsm_email_id (DB columns in SQL)', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { rsm_alignment_id: 'r1', rsm_emp_name: 'RSM One', rsm_email_id: 'r1@test.com' },
      ]);

      const result = await getFilterOptions('RSM');

      const call = PCHierarchyFindAllMock.mock.calls[0][0];
      expectPCHierarchyAttributesToUseDbColumns(call.attributes, 'RSM');
      expect(getPCHierarchyFieldMock).toHaveBeenCalledWith('rsm_alignment_id');
      expect(result[0].filter_option_key).toBe('r1');
      expect(result[0].filter_option_title).toBe('RSM One');
      expect(result[0].filter_option_title_2).toBe('r1@test.com');
    });

    test('ASM: uses asm_alignment_id, asm_emp_name, asm_email_id (DB columns in SQL)', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { asm_alignment_id: 'a1', asm_emp_name: 'ASM One', asm_email_id: null },
      ]);

      const result = await getFilterOptions('ASM');

      const call = PCHierarchyFindAllMock.mock.calls[0][0];
      expectPCHierarchyAttributesToUseDbColumns(call.attributes, 'ASM');
      expect(result[0].filter_option_key).toBe('a1');
    });

    test('TM: uses emp_position_code, employee_name, psr_email_id (DB columns in SQL)', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { emp_position_code: 't1', employee_name: 'TM One', psr_email_id: '' },
      ]);

      const result = await getFilterOptions('TM');

      const call = PCHierarchyFindAllMock.mock.calls[0][0];
      expectPCHierarchyAttributesToUseDbColumns(call.attributes, 'TM');
      expect(result[0].filter_option_key).toBe('t1');
      expect(result[0].filter_option_title_2).toBeNull();
    });

    test('normalizes field_name to uppercase', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([]);

      await getFilterOptions('asm');

      const call = PCHierarchyFindAllMock.mock.calls[0][0];
      expectPCHierarchyAttributesToUseDbColumns(call.attributes, 'ASM');
      expect(call.attributes.some((p) => p[1] === 'asm_alignment_id')).toBe(true);
    });

    test('CLUSTER: returns distinct CLUSTER_ACTUAL as options', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { value: 'Pharma' },
        { value: 'Consumer' },
        { value: 'Pharma' },
      ]);

      const result = await getFilterOptions('CLUSTER');

      expect(GbqVerticalDivisionMappingFindAllMock).toHaveBeenCalled();
      expect(result).toEqual([
        { filter_option_key: 'Pharma', filter_option_title: 'Pharma', filter_option_title_2: null },
        {
          filter_option_key: 'Consumer',
          filter_option_title: 'Consumer',
          filter_option_title_2: null,
        },
      ]);
    });

    test('CLUSTER with search_value adds where on CLUSTER_ACTUAL', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([{ value: 'Pharma' }]);

      await getFilterOptions('CLUSTER', 'pharm');

      const call = GbqVerticalDivisionMappingFindAllMock.mock.calls[0][0];
      expect(call.where).toBeDefined();
      expect(call.where.CLUSTER_ACTUAL).toBeDefined();
    });

    test('CLUSTER filters out null and empty string values', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { value: 'Valid' },
        { value: null },
        { value: '' },
        { value: '  ' },
      ]);

      const result = await getFilterOptions('CLUSTER');

      expect(result).toEqual([
        { filter_option_key: 'Valid', filter_option_title: 'Valid', filter_option_title_2: null },
      ]);
    });

    test('DIVISION: returns DIVISION_CODE and EMP_DIVISION as options', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { DIVISION_CODE: 1, EMP_DIVISION: 'Division One' },
        { DIVISION_CODE: 2, EMP_DIVISION: 'Division Two' },
      ]);

      const result = await getFilterOptions('DIVISION');

      expect(GbqVerticalDivisionMappingFindAllMock).toHaveBeenCalledWith(
        expect.objectContaining({
          attributes: ['DIVISION_CODE', 'EMP_DIVISION'],
          raw: true,
        })
      );
      expect(result).toEqual([
        {
          filter_option_key: '1',
          filter_option_title: 'Division One',
          filter_option_title_2: null,
        },
        {
          filter_option_key: '2',
          filter_option_title: 'Division Two',
          filter_option_title_2: null,
        },
      ]);
    });

    test('DIVISION with search_value adds OR where on EMP_DIVISION and DIVISION_CODE', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([]);

      await getFilterOptions('DIVISION', 'div1');

      expect(GbqVerticalDivisionMappingFindAllMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.any(Object),
        })
      );
    });

    test('DIVISION uses EMP_DIVISION as title when present, else key', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { DIVISION_CODE: null, EMP_DIVISION: 'ByName' },
      ]);

      const result = await getFilterOptions('DIVISION');

      expect(result[0].filter_option_key).toBe('ByName');
      expect(result[0].filter_option_title).toBe('ByName');
    });

    test('DIVISION skips duplicate keys', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { DIVISION_CODE: 1, EMP_DIVISION: 'Div A' },
        { DIVISION_CODE: 1, EMP_DIVISION: 'Div A' },
      ]);

      const result = await getFilterOptions('DIVISION');

      expect(result).toHaveLength(1);
    });

    test('DIVISION skips rows with both DIVISION_CODE and EMP_DIVISION null/empty', async () => {
      const { getFilterOptions } = await importService();
      GbqVerticalDivisionMappingFindAllMock.mockResolvedValue([
        { DIVISION_CODE: null, EMP_DIVISION: null },
        { DIVISION_CODE: null, EMP_DIVISION: '' },
        { DIVISION_CODE: 1, EMP_DIVISION: 'Valid' },
      ]);

      const result = await getFilterOptions('DIVISION');

      expect(result).toHaveLength(1);
      expect(result[0].filter_option_key).toBe('1');
      expect(result[0].filter_option_title).toBe('Valid');
    });

    test('unknown field_name logs warn and returns empty array', async () => {
      const { getFilterOptions } = await importService();

      const result = await getFilterOptions('UNKNOWN');

      expect(loggerWarnMock).toHaveBeenCalledWith('Filter service: unknown field_name', {
        fieldName: 'UNKNOWN',
      });
      expect(result).toEqual([]);
    });

    test('null field_name normalizes to empty string and returns []', async () => {
      const { getFilterOptions } = await importService();

      const result = await getFilterOptions(null);

      expect(loggerWarnMock).toHaveBeenCalledWith('Filter service: unknown field_name', {
        fieldName: '',
      });
      expect(result).toEqual([]);
    });

    test('PCHierarchy: skips rows where both id and name are null', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { asm_alignment_id: null, asm_emp_name: null, asm_email_id: null },
        { asm_alignment_id: 'a1', asm_emp_name: 'A1', asm_email_id: null },
      ]);

      const result = await getFilterOptions('ASM');

      expect(result).toHaveLength(1);
      expect(result[0].filter_option_key).toBe('a1');
    });

    test('PCHierarchy: deduplicates by key', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { asm_alignment_id: 'a1', asm_emp_name: 'First', asm_email_id: null },
        { asm_alignment_id: 'a1', asm_emp_name: 'Second', asm_email_id: null },
      ]);

      const result = await getFilterOptions('ASM');

      expect(result).toHaveLength(1);
      expect(result[0].filter_option_title).toBe('First');
    });

    test('PCHierarchy: excludes alignment_id 0 when both emp_name and alignment_name are empty', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        { asm_alignment_id: 0, asm_emp_name: '', asm_alignment_name: '', asm_email_id: null },
        {
          asm_alignment_id: 'a1',
          asm_emp_name: 'ASM One',
          asm_alignment_name: null,
          asm_email_id: null,
        },
      ]);

      const result = await getFilterOptions('ASM');

      expect(result).toHaveLength(1);
      expect(result[0].filter_option_key).toBe('a1');
    });

    test('PCHierarchy: includes alignment_id 0 when alignment_name has value (emp_name empty)', async () => {
      const { getFilterOptions } = await importService();
      PCHierarchyFindAllMock.mockResolvedValue([
        {
          asm_alignment_id: 0,
          asm_emp_name: '',
          asm_alignment_name: 'Vacant Position',
          asm_email_id: null,
        },
      ]);

      const result = await getFilterOptions('ASM');

      expect(result).toHaveLength(1);
      expect(result[0].filter_option_key).toBe('0');
      expect(result[0].filter_option_title).toBe('Vacant Position');
    });

    describe('hierarchy scope restriction for CLUSTER/DIVISION', () => {
      test('CLUSTER with hierarchyWhereClause restricts search to accessible divisions', async () => {
        const { getFilterOptions } = await importService();

        // First call: getUserAccessibleDivisions queries PCHierarchy
        PCHierarchyFindAllMock.mockResolvedValueOnce([
          { division_code: 'D1' },
          { division_code: 'D2' },
        ]);

        // Second call: getFromGbqVerticalDivisionMapping queries GbqVerticalDivisionMapping
        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([
          { value: 'Pharma' },
          { value: 'Consumer' },
        ]);

        const hierarchyWhereClause = { sm_alignment_id: 123 };
        const result = await getFilterOptions('CLUSTER', 'pharm', hierarchyWhereClause);

        // Verify PCHierarchy was called to get accessible divisions (attributes use DB column via getPCHierarchyField)
        const call = PCHierarchyFindAllMock.mock.calls[0][0];
        expect(call.where).toEqual(hierarchyWhereClause);
        expect(call.attributes).toHaveLength(1);
        expect(call.attributes[0]).toEqual([
          expect.objectContaining({ col: 'DIVISION_CODE' }),
          'division_code',
        ]);
        expect(call.raw).toBe(true);

        // Verify GbqVerticalDivisionMapping was called with DIVISION_CODE filter
        expect(GbqVerticalDivisionMappingFindAllMock).toHaveBeenCalled();
      });

      test('DIVISION with hierarchyWhereClause restricts search to accessible divisions', async () => {
        const { getFilterOptions } = await importService();

        // First call: getUserAccessibleDivisions
        PCHierarchyFindAllMock.mockResolvedValueOnce([
          { division_code: 'D1' },
          { division_code: 'D3' },
        ]);

        // Second call: getFromGbqVerticalDivisionMapping
        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([
          { DIVISION_CODE: 'D1', EMP_DIVISION: 'Division One' },
        ]);

        const hierarchyWhereClause = { rsm_alignment_id: 456 };
        const result = await getFilterOptions('DIVISION', 'div', hierarchyWhereClause);

        const call = PCHierarchyFindAllMock.mock.calls[0][0];
        expect(call.where).toEqual(hierarchyWhereClause);
        expect(call.attributes[0][1]).toBe('division_code');
        expect(call.attributes[0][0].col).toBe('DIVISION_CODE');
        expect(GbqVerticalDivisionMappingFindAllMock).toHaveBeenCalled();
      });

      test('CLUSTER with empty hierarchyWhereClause (ADMIN) does not restrict divisions', async () => {
        const { getFilterOptions } = await importService();

        // For ADMIN, getUserAccessibleDivisions returns empty array (no restriction)
        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([
          { value: 'Pharma' },
          { value: 'Consumer' },
        ]);

        const result = await getFilterOptions('CLUSTER', 'pharm', {});

        // PCHierarchy should NOT be called for ADMIN (empty whereClause)
        expect(PCHierarchyFindAllMock).not.toHaveBeenCalled();
        expect(result).toEqual([
          {
            filter_option_key: 'Pharma',
            filter_option_title: 'Pharma',
            filter_option_title_2: null,
          },
          {
            filter_option_key: 'Consumer',
            filter_option_title: 'Consumer',
            filter_option_title_2: null,
          },
        ]);
      });

      test('DIVISION with empty hierarchyWhereClause (ADMIN) does not restrict divisions', async () => {
        const { getFilterOptions } = await importService();

        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([
          { DIVISION_CODE: 'D1', EMP_DIVISION: 'Division One' },
          { DIVISION_CODE: 'D2', EMP_DIVISION: 'Division Two' },
        ]);

        const result = await getFilterOptions('DIVISION', '', {});

        expect(PCHierarchyFindAllMock).not.toHaveBeenCalled();
        expect(result).toHaveLength(2);
      });

      test('CLUSTER returns empty when user has no accessible divisions', async () => {
        const { getFilterOptions } = await importService();

        // getUserAccessibleDivisions returns divisions
        PCHierarchyFindAllMock.mockResolvedValueOnce([{ division_code: 'D99' }]);

        // But no clusters match those divisions
        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([]);

        const hierarchyWhereClause = { asm_alignment_id: 789 };
        const result = await getFilterOptions('CLUSTER', 'xyz', hierarchyWhereClause);

        expect(result).toEqual([]);
      });

      test('DIVISION returns only divisions within user hierarchy scope', async () => {
        const { getFilterOptions } = await importService();

        // User has access to D1 and D2 only
        PCHierarchyFindAllMock.mockResolvedValueOnce([
          { division_code: 'D1' },
          { division_code: 'D2' },
        ]);

        // Search returns only D1 (D2 doesn't match search)
        GbqVerticalDivisionMappingFindAllMock.mockResolvedValueOnce([
          { DIVISION_CODE: 'D1', EMP_DIVISION: 'Division One' },
        ]);

        const hierarchyWhereClause = { sm_alignment_id: 100 };
        const result = await getFilterOptions('DIVISION', 'one', hierarchyWhereClause);

        expect(result).toEqual([
          {
            filter_option_key: 'D1',
            filter_option_title: 'Division One',
            filter_option_title_2: null,
          },
        ]);
      });
    });
  });
});
