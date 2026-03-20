import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/role-validation/services/role-validation.service.js';

describe('role-validation.service getPositionFromEmail', () => {
  let PCHierarchyFindOneMock;
  let emailWhereMock;
  let normalizeEmailMock;
  let loggerErrorMock;

  const importService = async () => {
    jest.resetModules();

    PCHierarchyFindOneMock = jest.fn();
    emailWhereMock = jest.fn((column, email) => ({ column, email }));
    normalizeEmailMock = jest.fn((e) => (e && e.trim().toLowerCase()) || '');
    loggerErrorMock = jest.fn();

    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        PCHierarchy: {
          findOne: PCHierarchyFindOneMock,
        },
      },
    }));

    jest.unstable_mockModule('../../../../src/utils/astra-report.util.js', () => ({
      emailWhere: emailWhereMock,
      normalizeEmail: normalizeEmailMock,
    }));

    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { error: loggerErrorMock, info: jest.fn(), warn: jest.fn() },
    }));

    return import(SERVICE_PATH);
  };

  test('calls emailWhere with DB column names (uppercase) for PCHierarchy', async () => {
    const { getPositionFromEmail } = await importService();

    PCHierarchyFindOneMock.mockResolvedValueOnce({
      psr_email_id: null,
      asm_email_id: null,
      rsm_email_id: 'rsm@example.com',
      sm_email_id: null,
      nsm_email_id: null,
      dh_email_id: null,
      vh_email_id: null,
      ih_email_id: null,
    });

    await getPositionFromEmail('RSM@Example.com');

    expect(normalizeEmailMock).toHaveBeenCalledWith('RSM@Example.com');
    expect(PCHierarchyFindOneMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.any(Object),
        raw: true,
      })
    );
    expect(emailWhereMock).toHaveBeenCalledWith('PSR_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('ASM_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('RSM_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('SM_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('NSM_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('DH_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('VH_EMAIL_ID', 'rsm@example.com');
    expect(emailWhereMock).toHaveBeenCalledWith('IH_EMAIL_ID', 'rsm@example.com');
  });

  test('returns role when user found in hierarchy', async () => {
    const { getPositionFromEmail } = await importService();

    PCHierarchyFindOneMock.mockResolvedValueOnce({
      psr_email_id: null,
      asm_email_id: null,
      rsm_email_id: 'rsm@example.com',
      sm_email_id: null,
      nsm_email_id: null,
      dh_email_id: null,
      vh_email_id: null,
      ih_email_id: null,
    });

    const result = await getPositionFromEmail('rsm@example.com');

    expect(result).toEqual({ role: 'RSM' });
  });

  test('throws when user not found in hierarchy', async () => {
    const { getPositionFromEmail } = await importService();

    PCHierarchyFindOneMock.mockResolvedValueOnce(null);

    await expect(getPositionFromEmail('unknown@example.com')).rejects.toThrow(
      'User not found in hierarchy'
    );
  });

  test('throws when role cannot be identified', async () => {
    const { getPositionFromEmail } = await importService();

    PCHierarchyFindOneMock.mockResolvedValueOnce({
      psr_email_id: null,
      asm_email_id: null,
      rsm_email_id: null,
      sm_email_id: null,
      nsm_email_id: null,
      dh_email_id: null,
      vh_email_id: null,
      ih_email_id: null,
    });

    await expect(getPositionFromEmail('no-role@example.com')).rejects.toThrow(
      'Role not identified'
    );
  });

  test('logs and rethrows on database error', async () => {
    const { getPositionFromEmail } = await importService();

    PCHierarchyFindOneMock.mockRejectedValueOnce(new Error('Connection refused'));

    await expect(getPositionFromEmail('user@example.com')).rejects.toThrow('Connection refused');
    expect(loggerErrorMock).toHaveBeenCalled();
  });
});
