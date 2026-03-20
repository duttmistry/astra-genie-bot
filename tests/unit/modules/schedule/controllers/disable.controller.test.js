/**
 * Unit tests for schedule disable.controller.js (setScheduleActive)
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';
const CONTROLLER_PATH = '../../../../../src/modules/schedule/controllers/disable.controller.js';

describe('schedule disable.controller', () => {
  let setScheduleActiveMock;
  let successResponseMock;
  let errorResponseMock;
  let req;
  let res;
  let next;

  beforeEach(async () => {
    jest.resetModules();
    setScheduleActiveMock = jest.fn().mockResolvedValue({
      id: 1,
      userEmail: 'u@test.com',
      isActive: false,
    });
    successResponseMock = jest.fn();
    errorResponseMock = jest.fn();
    jest.unstable_mockModule(SERVICE_PATH, () => ({
      setScheduleActive: setScheduleActiveMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), warn: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/utils/audit.service.js', () => ({
      default: { log: jest.fn().mockResolvedValue(undefined) },
    }));

    req = {
      headers: { user_email: 'u@test.com', schedule_id: '1' },
      body: { is_active: false },
      requestId: 'req-1',
    };
    res = {};
    next = jest.fn();
  });

  it('calls setScheduleActive and returns 200 with disabled message', async () => {
    const { setScheduleActive } = await import(CONTROLLER_PATH);
    await setScheduleActive(req, res, next);
    expect(setScheduleActiveMock).toHaveBeenCalledWith('1', false, 'u@test.com');
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      expect.objectContaining({ isActive: false }),
      200,
      'req-1',
      req,
      expect.stringMatching(/disabled/)
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 400 when is_active is not boolean', async () => {
    req.body = { is_active: 'false' };
    const { setScheduleActive } = await import(CONTROLLER_PATH);
    await setScheduleActive(req, res, next);
    expect(setScheduleActiveMock).not.toHaveBeenCalled();
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'is_active is required and must be a boolean',
      400,
      'VALIDATION_ERROR',
      'req-1',
      req
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('passes service errors to next()', async () => {
    setScheduleActiveMock.mockRejectedValueOnce(new Error('Schedule not found'));
    const { setScheduleActive } = await import(CONTROLLER_PATH);
    await setScheduleActive(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
