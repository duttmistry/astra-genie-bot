/**
 * Unit tests for schedule create.controller.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';
const CONTROLLER_PATH = '../../../../../src/modules/schedule/controllers/create.controller.js';

describe('schedule create.controller', () => {
  let createScheduleMock;
  let successResponseMock;
  let req;
  let res;
  let next;

  beforeEach(async () => {
    jest.resetModules();
    createScheduleMock = jest.fn().mockResolvedValue({
      id: 1,
      userEmail: 'u@test.com',
      reportType: 'astra_report',
      frequency: 'DAILY',
      scheduleTime: '09:30',
      isActive: true,
    });
    successResponseMock = jest.fn();
    jest.unstable_mockModule(SERVICE_PATH, () => ({
      createSchedule: createScheduleMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: jest.fn(),
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), warn: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/utils/audit.service.js', () => ({
      default: { log: jest.fn().mockResolvedValue(undefined) },
    }));

    req = {
      headers: { user_email: 'u@test.com' },
      body: {
        reportType: 'astra_report',
        frequency: 'DAILY',
        scheduleTime: '09:30',
      },
      requestId: 'req-1',
    };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
  });

  it('calls createSchedule with body + userEmail from headers and returns 201', async () => {
    const { createSchedule } = await import(CONTROLLER_PATH);
    await createSchedule(req, res, next);
    expect(createScheduleMock).toHaveBeenCalledTimes(1);
    expect(createScheduleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: 'u@test.com',
        reportType: 'astra_report',
        frequency: 'DAILY',
        scheduleTime: '09:30',
      })
    );
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      expect.any(Object),
      201,
      'req-1',
      req,
      'Schedule created successfully'
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards filters field from request body', async () => {
    req.body.filters = { month: 'foo' };
    const { createSchedule } = await import(CONTROLLER_PATH);
    await createSchedule(req, res, next);
    expect(createScheduleMock).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { month: 'foo' } })
    );
  });

  it('passes errors to next()', async () => {
    createScheduleMock.mockRejectedValueOnce(new Error('Validation failed'));
    const { createSchedule } = await import(CONTROLLER_PATH);
    await createSchedule(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(successResponseMock).not.toHaveBeenCalled();
  });
});
