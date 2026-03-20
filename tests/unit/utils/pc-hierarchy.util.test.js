import { jest } from '@jest/globals';

const UTIL_PATH = '../../../src/utils/pc-hierarchy.util.js';

describe('pc-hierarchy.util getPCHierarchyField', () => {
  const rawAttributes = {
    rsm_alignment_id: { field: 'RSM_ALIGNMENT_ID' },
    rsm_emp_name: { field: 'RSM_EMP_NAME' },
    rsm_email_id: { field: 'RSM_EMAIL_ID' },
    rsm_emp_code: { field: 'RSM_EMP_CODE' },
    rsm_alignment_name: { field: 'RSM_ALIGNMENT_NAME' },
    asm_alignment_id: { field: 'ASM_ALIGNMENT_ID' },
    sm_alignment_id: { field: 'SM_ALIGNMENT_ID' },
    ih_alignment_id: { field: 'IH_ALIGNMENT_ID' },
    emp_position_code: { field: 'EMP_POSITION_CODE' },
    division_code: { field: 'DIVISION_CODE' },
    emp_division: { field: 'EMP_DIVISION' },
    time_key: { field: 'TIME_KEY' },
  };

  const importUtil = async () => {
    jest.resetModules();
    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        PCHierarchy: {
          rawAttributes,
        },
      },
    }));
    const mod = await import(UTIL_PATH);
    return mod;
  };

  test('returns DB column name (uppercase) for known attribute', async () => {
    const { getPCHierarchyField } = await importUtil();

    expect(getPCHierarchyField('rsm_alignment_id')).toBe('RSM_ALIGNMENT_ID');
    expect(getPCHierarchyField('rsm_emp_name')).toBe('RSM_EMP_NAME');
    expect(getPCHierarchyField('rsm_email_id')).toBe('RSM_EMAIL_ID');
    expect(getPCHierarchyField('division_code')).toBe('DIVISION_CODE');
    expect(getPCHierarchyField('emp_division')).toBe('EMP_DIVISION');
    expect(getPCHierarchyField('time_key')).toBe('TIME_KEY');
  });

  test('returns attribute as-is when not in rawAttributes', async () => {
    const { getPCHierarchyField } = await importUtil();

    expect(getPCHierarchyField('unknown_attr')).toBe('unknown_attr');
    expect(getPCHierarchyField('')).toBe('');
  });

  test('returns attribute when rawAttributes[attr] has no field', async () => {
    jest.resetModules();
    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        PCHierarchy: {
          rawAttributes: {
            some_attr: { type: 'STRING' },
          },
        },
      },
    }));
    const { getPCHierarchyField } = await import(UTIL_PATH);

    expect(getPCHierarchyField('some_attr')).toBe('some_attr');
  });
});
