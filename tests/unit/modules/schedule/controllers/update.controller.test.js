/**
 * Unit tests for schedule update.controller.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';
const CONTROLLER_PATH = '../../../../../src/modules/schedule/controllers/update.controller.js';

describe('schedule update.controller', () => {
  let updateScheduleMock;
  let successResponseMock;
  let req;
  let res;
  let next;

  beforeEach(async () => {
    jest.resetModules();
    updateScheduleMock = jest.fn().mockResolvedValue({
      id: 1,
      userEmail: 'u@test.com',
      reportType: 'astra_report',
      scheduleTime: '10:00',
    });
    successResponseMock = jest.fn();
    jest.unstable_mockModule(SERVICE_PATH, () => ({
      updateSchedule: updateScheduleMock,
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
      headers: { user_email: 'u@test.com', schedule_id: '1' },
      body: { scheduleTime: '10:00' },
      requestId: 'req-1',
    };
    res = {};
    next = jest.fn();
  });

  it('calls updateSchedule with id, body, userEmail and returns 200', async () => {
    const { updateSchedule } = await import(CONTROLLER_PATH);
    await updateSchedule(req, res, next);
    expect(updateScheduleMock).toHaveBeenCalledWith('1', { scheduleTime: '10:00' }, 'u@test.com');
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      expect.any(Object),
      200,
      'req-1',
      req,
      'Schedule updated successfully'
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('passes errors to next()', async () => {
    updateScheduleMock.mockRejectedValueOnce(new Error('Not found'));
    const { updateSchedule } = await import(CONTROLLER_PATH);
    await updateSchedule(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
