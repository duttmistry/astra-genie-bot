/**
 * Unit tests for schedule delete.controller.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';
const CONTROLLER_PATH = '../../../../../src/modules/schedule/controllers/delete.controller.js';

describe('schedule delete.controller', () => {
  let deleteScheduleMock;
  let successResponseMock;
  let req;
  let res;
  let next;

  beforeEach(async () => {
    jest.resetModules();
    deleteScheduleMock = jest.fn().mockResolvedValue({
      id: 1,
      userEmail: 'u@test.com',
      reportType: 'astra_report',
    });
    successResponseMock = jest.fn();
    jest.unstable_mockModule(SERVICE_PATH, () => ({
      deleteSchedule: deleteScheduleMock,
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
      requestId: 'req-1',
    };
    res = {};
    next = jest.fn();
  });

  it('calls deleteSchedule with id and userEmail and returns 200', async () => {
    const { deleteSchedule } = await import(CONTROLLER_PATH);
    await deleteSchedule(req, res, next);
    expect(deleteScheduleMock).toHaveBeenCalledWith('1', 'u@test.com');
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { id: 1, reportType: 'astra_report' },
      200,
      'req-1',
      req,
      'Schedule deleted successfully'
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('passes errors to next()', async () => {
    deleteScheduleMock.mockRejectedValueOnce(new Error('Schedule not found'));
    const { deleteSchedule } = await import(CONTROLLER_PATH);
    await deleteSchedule(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
