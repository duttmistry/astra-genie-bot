import { jest } from '@jest/globals';

const ROUTES_PATH = '../../../src/routes/schedule.routes.js';

describe('schedule.routes', () => {
  let router;
  let controllerMocks;
  let validateMock;
  let validateScheduleHeadersMock;
  let validateUserMock;
  let checkUserReportAccessMock;
  let errorResponseMock;
  let loggerMock;
  let auditLogMock;

  const importRoutes = async () => {
    jest.resetModules();
    controllerMocks = {
      getSchedules: jest.fn(),
      createSchedule: jest.fn(),
      setScheduleActive: jest.fn(),
      updateSchedule: jest.fn(),
      deleteSchedule: jest.fn(),
    };
    validateMock = jest.fn(() => (req, res, next) => next());
    validateScheduleHeadersMock = jest.fn(() => (req, res, next) => next());
    validateUserMock = jest.fn();
    checkUserReportAccessMock = jest.fn();
    errorResponseMock = jest.fn();
    loggerMock = { warn: jest.fn(), error: jest.fn() };
    auditLogMock = jest.fn().mockResolvedValue(undefined);

    jest.unstable_mockModule('../../../src/modules/schedule/controllers/index.js', () => controllerMocks);
    jest.unstable_mockModule('../../../src/middleware/validator.js', () => ({
      validate: validateMock,
    }));
    jest.unstable_mockModule('../../../src/validators/schedule.validator.js', () => ({
      createScheduleSchema: {},
      updateScheduleSchema: {},
      disableScheduleSchema: {},
      scheduleHeaderSchema: {},
      scheduleHeaderWithIdSchema: {},
      getSchedulesHeaderSchema: {},
      validateScheduleHeaders: validateScheduleHeadersMock,
    }));
    jest.unstable_mockModule(
      '../../../src/modules/default-filters/services/default-filters.service.js',
      () => ({
        validateUser: validateUserMock,
        checkUserReportAccess: checkUserReportAccessMock,
      })
    );
    jest.unstable_mockModule('../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../src/utils/audit.service.js', () => ({
      default: { log: auditLogMock },
    }));

    const mod = await import(ROUTES_PATH);
    router = mod.default;
  };

  const getRouteLayer = (method, path) =>
    router.stack.find((l) => l.route?.path === path && l.route?.methods?.[method]);

  test('registers all schedule routes with controller handlers', async () => {
    await importRoutes();

    expect(getRouteLayer('get', '/')).toBeDefined();
    expect(getRouteLayer('post', '/').route.stack.at(-1).handle).toBe(controllerMocks.createSchedule);
    expect(getRouteLayer('patch', '/active').route.stack.at(-1).handle).toBe(
      controllerMocks.setScheduleActive
    );
    expect(getRouteLayer('put', '/').route.stack.at(-1).handle).toBe(controllerMocks.updateSchedule);
    expect(getRouteLayer('delete', '/').route.stack.at(-1).handle).toBe(
      controllerMocks.deleteSchedule
    );
  });

  test('ensureScheduleReportAccess calls next when reportType is missing', async () => {
    await importRoutes();
    const middleware = getRouteLayer('post', '/').route.stack[2].handle;
    const next = jest.fn();

    await middleware({ headers: { user_email: 'u@test.com' }, body: {} }, {}, next);

    expect(next).toHaveBeenCalled();
  });

  test('ensureScheduleReportAccess rejects unknown user', async () => {
    await importRoutes();
    const middleware = getRouteLayer('post', '/').route.stack[2].handle;
    validateUserMock.mockResolvedValueOnce(null);
    const req = { headers: { user_email: 'u@test.com' }, body: { reportType: 'R1' }, requestId: 'r1' };

    await middleware(req, {}, jest.fn());

    expect(errorResponseMock).toHaveBeenCalledWith(
      {},
      'User not found in admin table or PC hierarchy. Please contact your administrator.',
      403,
      'FORBIDDEN',
      'r1',
      req
    );
    expect(auditLogMock).toHaveBeenCalled();
  });

  test('ensureScheduleReportAccess rejects missing report permission', async () => {
    await importRoutes();
    const middleware = getRouteLayer('post', '/').route.stack[2].handle;
    validateUserMock.mockResolvedValueOnce({ email: 'u@test.com' });
    checkUserReportAccessMock.mockResolvedValueOnce(false);
    const req = { headers: { user_email: 'u@test.com' }, body: { reportType: 'R1' }, requestId: 'r1' };

    await middleware(req, {}, jest.fn());

    expect(errorResponseMock).toHaveBeenCalledWith(
      {},
      'You do not have permission to schedule this report. Please contact your administrator.',
      403,
      'FORBIDDEN',
      'r1',
      req
    );
  });

  test('ensureScheduleReportAccess handles known validation errors and unexpected errors', async () => {
    await importRoutes();
    const middleware = getRouteLayer('post', '/').route.stack[2].handle;
    const req = { headers: { user_email: 'u@test.com' }, body: { reportType: 'R1' }, requestId: 'r1' };

    validateUserMock.mockRejectedValueOnce(new Error('User not found in hierarchy'));
    await middleware(req, {}, jest.fn());
    expect(errorResponseMock).toHaveBeenCalledWith(
      {},
      'User not found in hierarchy',
      400,
      'BAD_REQUEST',
      'r1',
      req
    );

    validateUserMock.mockRejectedValueOnce(new Error('db exploded'));
    await middleware(req, {}, jest.fn());
    expect(errorResponseMock).toHaveBeenCalledWith(
      {},
      'Failed to validate report access. Please try again or contact your administrator.',
      500,
      'INTERNAL_SERVER_ERROR',
      'r1',
      req
    );
  });

  test('ensureScheduleReportAccess calls next on success', async () => {
    await importRoutes();
    const middleware = getRouteLayer('put', '/').route.stack[2].handle;
    validateUserMock.mockResolvedValueOnce({ email: 'u@test.com' });
    checkUserReportAccessMock.mockResolvedValueOnce(true);
    const next = jest.fn();

    await middleware(
      { headers: { user_email: 'u@test.com' }, body: { reportType: 'R1' }, requestId: 'r1' },
      {},
      next
    );

    expect(next).toHaveBeenCalled();
  });
});
