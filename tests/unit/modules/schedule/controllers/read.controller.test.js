/**
 * Unit tests for schedule read.controller.js (getSchedules)
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';
const CONTROLLER_PATH = '../../../../../src/modules/schedule/controllers/read.controller.js';

describe('schedule read.controller', () => {
  let getSchedulesByUserMock;
  let successResponseMock;
  let req;
  let res;
  let next;

  beforeEach(async () => {
    jest.resetModules();
    getSchedulesByUserMock = jest
      .fn()
      .mockResolvedValue([
        { id: 1, userEmail: 'u@test.com', reportType: 'astra_report', scheduleTime: '09:30' },
      ]);
    successResponseMock = jest.fn();
    jest.unstable_mockModule(SERVICE_PATH, () => ({
      getSchedulesByUser: getSchedulesByUserMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), warn: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/utils/audit.service.js', () => ({
      default: { log: jest.fn().mockResolvedValue(undefined) },
    }));

    req = {
      headers: { user_email: 'u@test.com' },
      get: jest.fn((h) =>
        h === 'user-email' ? undefined : h === 'is-active' ? undefined : undefined
      ),
      requestId: 'req-1',
    };
    res = {};
    next = jest.fn();
  });

  it('uses user_email from headers and returns schedules', async () => {
    req.headers.user_email = 'u@test.com';
    req.get = jest.fn((name) =>
      name === 'user-email' ? undefined : name === 'is-active' ? undefined : undefined
    );
    const { getSchedules } = await import(CONTROLLER_PATH);
    await getSchedules(req, res, next);
    expect(getSchedulesByUserMock).toHaveBeenCalledWith('u@test.com', { is_active: undefined });
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { schedules: expect.any(Array) },
      200,
      'req-1',
      req,
      'Schedules fetched successfully'
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('uses user-email header when user_email not set', async () => {
    req.headers = {};
    req.get = jest.fn((name) => (name === 'user-email' ? 'u2@test.com' : undefined));
    const { getSchedules } = await import(CONTROLLER_PATH);
    await getSchedules(req, res, next);
    expect(getSchedulesByUserMock).toHaveBeenCalledWith('u2@test.com', expect.any(Object));
  });

  it('passes is_active when header is true', async () => {
    req.headers.user_email = 'u@test.com';
    req.headers.is_active = 'true';
    req.get = jest.fn((name) => (name === 'is-active' ? 'true' : undefined));
    const { getSchedules } = await import(CONTROLLER_PATH);
    await getSchedules(req, res, next);
    expect(getSchedulesByUserMock).toHaveBeenCalledWith('u@test.com', { is_active: true });
  });

  it('passes errors to next()', async () => {
    getSchedulesByUserMock.mockRejectedValueOnce(new Error('DB error'));
    const { getSchedules } = await import(CONTROLLER_PATH);
    await getSchedules(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
