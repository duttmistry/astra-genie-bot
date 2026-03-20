/**
 * Unit tests for role-validation read.controller.js
 */
import { jest } from '@jest/globals';

const CONTROLLER_PATH = '../../../../src/modules/role-validation/controllers/read.controller.js';

describe('role-validation read.controller', () => {
  let getPositionFromEmailMock;
  let errorResponseMock;
  let successResponseMock;
  let loggerErrorMock;

  const importController = async () => {
    jest.resetModules();
    getPositionFromEmailMock = jest.fn();
    errorResponseMock = jest.fn((res, msg, status) => ({ res, msg, status }));
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    loggerErrorMock = jest.fn();

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { error: loggerErrorMock, warn: jest.fn(), info: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../src/modules/role-validation/services/role-validation.service.js', () => ({
      getPositionFromEmail: getPositionFromEmailMock,
    }));

    return import(CONTROLLER_PATH);
  };

  test('IsUserInGbqPCHierarchy returns 400 when email header missing', async () => {
    const { IsUserInGbqPCHierarchy } = await importController();

    const req = { headers: {}, requestId: 'req-1' };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await IsUserInGbqPCHierarchy(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required',
      400,
      'BAD_REQUEST',
      'req-1',
      req
    );
    expect(getPositionFromEmailMock).not.toHaveBeenCalled();
  });

  test('IsUserInGbqPCHierarchy returns 200 with is_user_available true when user found', async () => {
    const { IsUserInGbqPCHierarchy } = await importController();
    getPositionFromEmailMock.mockResolvedValueOnce({ role: 'ASM' });

    const req = { headers: { email: 'user@test.com' }, requestId: 'req-2', originalUrl: '/api/v1/user-validation', path: '/user-validation' };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await IsUserInGbqPCHierarchy(req, res);

    expect(getPositionFromEmailMock).toHaveBeenCalledWith('user@test.com');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      path: '/api/v1/user-validation',
      success: true,
      data: { is_user_available: true, message: 'User found in hierarchy' },
      requestId: 'req-2',
    });
  });

  test('IsUserInGbqPCHierarchy returns 200 with is_user_available false when role null', async () => {
    const { IsUserInGbqPCHierarchy } = await importController();
    getPositionFromEmailMock.mockResolvedValueOnce({ role: null });

    const req = { headers: { email: 'nobody@test.com' }, requestId: 'req-3', path: '/' };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await IsUserInGbqPCHierarchy(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_user_available: false, message: 'User found in hierarchy' }),
      })
    );
  });

  test('when error.message is User not found in hierarchy, returns successResponse with is_user_available false', async () => {
    const { IsUserInGbqPCHierarchy } = await importController();
    getPositionFromEmailMock.mockRejectedValueOnce(new Error('User not found in hierarchy'));

    const req = { headers: { email: 'unknown@test.com' }, requestId: 'req-4' };
    const res = {};

    await IsUserInGbqPCHierarchy(req, res);

    expect(loggerErrorMock).toHaveBeenCalled();
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      {
        is_user_available: false,
        message: "We couldn't find your data. Please contact support for assistance.",
      },
      200,
      'req-4',
      req
    );
  });

  test('when generic error thrown, returns errorResponse 500', async () => {
    const { IsUserInGbqPCHierarchy } = await importController();
    getPositionFromEmailMock.mockRejectedValueOnce(new Error('DB connection failed'));

    const req = { headers: { email: 'u@test.com' }, requestId: 'req-5' };
    const res = {};

    await IsUserInGbqPCHierarchy(req, res);

    expect(loggerErrorMock).toHaveBeenCalled();
    expect(errorResponseMock).toHaveBeenCalledWith(res, 'Internal server error', 500, 'INTERNAL_ERROR', 'req-5', req);
  });
});
