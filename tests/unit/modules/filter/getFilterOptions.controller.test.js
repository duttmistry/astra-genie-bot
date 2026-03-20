import { jest } from '@jest/globals';

const CONTROLLER_PATH = '../../../../src/modules/filter/controllers/getFilterOptions.controller.js';

describe('filter/getFilterOptions.controller', () => {
  let successResponseMock;
  let errorResponseMock;
  let getFilterOptionsMock;
  let auditLogMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let loggerWarnMock;
  let getRoleAndScopeForFiltersMock;

  const importController = async () => {
    jest.resetModules();

    successResponseMock = jest.fn((res, data, status, reqId, req, message) => ({
      res,
      data,
      status,
    }));
    errorResponseMock = jest.fn((res, message, status, code, reqId, req) => ({
      res,
      message,
      status,
    }));
    getFilterOptionsMock = jest.fn();
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    loggerWarnMock = jest.fn();
    getRoleAndScopeForFiltersMock = jest.fn().mockResolvedValue({
      role: 'ADMIN',
      whereClause: {},
    });

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/filter/services/filter.service.js', () => ({
      getFilterOptions: getFilterOptionsMock,
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/reports/services/astra-report.service.js',
      () => ({
        getRoleAndScopeForFilters: getRoleAndScopeForFiltersMock,
        getAdminPositionFromEmail: jest.fn().mockResolvedValue(null),
        getHierarchyContextForFilters: jest.fn().mockResolvedValue({}),
      })
    );
    jest.unstable_mockModule('../../../../src/utils/hierarchy-filters.util.js', () => ({
      getHierarchyFilterOptions: jest.fn().mockResolvedValue({ division: [], cluster: [] }),
    }));
    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, error: loggerErrorMock, warn: loggerWarnMock },
    }));

    return import(CONTROLLER_PATH);
  };

  const createReq = (overrides = {}) => ({
    filterParams: {
      field_name: 'ASM',
      search_value: null,
      bodyFilters: { month: 'current_month' },
    },
    headers: { user_email: 'user@test.com' },
    requestId: 'req-1',
    ...overrides,
  });

  const createRes = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  describe('getFilterOptions', () => {
    test('returns success with options when service returns data', async () => {
      const { getFilterOptions } = await importController();
      const options = [
        { filter_option_key: 'a1', filter_option_title: 'ASM One', filter_option_title_2: null },
      ];
      getFilterOptionsMock.mockResolvedValue(options);

      const req = createReq();
      const res = createRes();

      await getFilterOptions(req, res);

      expect(getFilterOptionsMock).toHaveBeenCalledWith(
        'ASM',
        null,
        {},
        expect.objectContaining({ month: 'current_month' }),
        'ADMIN'
      );
      expect(auditLogMock).toHaveBeenCalledWith(
        'FILTER_OPTIONS_REQUESTED',
        expect.stringContaining('field_name ASM')
      );
      expect(loggerInfoMock).toHaveBeenCalledWith('Filter options returned', {
        field_name: 'ASM',
        role: 'ADMIN',
        optionCount: 1,
        duration: expect.any(String),
        requestId: 'req-1',
      });
      expect(successResponseMock).toHaveBeenCalledWith(
        res,
        { field_name: 'ASM', options },
        200,
        'req-1',
        req,
        'Filter options retrieved successfully'
      );
    });

    test('returns 400 when user_email header is missing', async () => {
      const { getFilterOptions } = await importController();

      const req = createReq({ headers: {} });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(auditLogMock).toHaveBeenCalledWith(
        'FILTER_VALIDATION_FAILED',
        'Filter options request failed: user_email header is required'
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'user_email header is required and cannot be empty',
        400,
        'VALIDATION_ERROR',
        'req-1',
        req
      );
    });

    test('returns 400 when user_email is invalid format', async () => {
      const { getFilterOptions } = await importController();

      const req = createReq({ headers: { user_email: 'not-an-email' } });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(auditLogMock).toHaveBeenCalledWith(
        'FILTER_VALIDATION_FAILED',
        'Filter options request failed: invalid email format for not-an-email'
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'user_email header must be a valid email address',
        400,
        'VALIDATION_ERROR',
        'req-1',
        req
      );
    });

    test('returns 400 when month is missing in bodyFilters', async () => {
      const { getFilterOptions } = await importController();

      const req = createReq({
        filterParams: {
          field_name: 'ASM',
          bodyFilters: {},
        },
      });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(auditLogMock).toHaveBeenCalledWith(
        'FILTER_VALIDATION_FAILED',
        'Filter options request failed: month is required in request body'
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'month is required',
        400,
        'VALIDATION_ERROR',
        'req-1',
        req
      );
    });

    test('returns 401 when getRoleAndScopeForFilters throws', async () => {
      const { getFilterOptions } = await importController();
      getRoleAndScopeForFiltersMock.mockRejectedValueOnce(
        new Error('User with email is not found in the system hierarchy.')
      );

      const req = createReq();
      const res = createRes();

      await getFilterOptions(req, res);

      expect(loggerWarnMock).toHaveBeenCalledWith(
        'Filter options: user role/scope could not be resolved',
        expect.objectContaining({ userEmail: 'user@test.com' })
      );
      expect(auditLogMock).toHaveBeenCalledWith(
        'UNAUTHORIZED_ACCESS',
        expect.stringContaining('not in hierarchy or role not identified')
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'User is not authorized to access filter options.',
        401,
        'UNAUTHORIZED',
        'req-1',
        req
      );
    });

    test('uses filterParams search_value when provided', async () => {
      const { getFilterOptions } = await importController();
      getFilterOptionsMock.mockResolvedValue([]);

      const req = createReq({
        filterParams: {
          field_name: 'CLUSTER',
          search_value: 'pharma',
          bodyFilters: { month: 'current_month' },
        },
      });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(getFilterOptionsMock).toHaveBeenCalledWith(
        'CLUSTER',
        'pharma',
        {},
        expect.objectContaining({ month: 'current_month' }),
        'ADMIN'
      );
    });

    test('returns errorResponse when service throws', async () => {
      const { getFilterOptions } = await importController();
      getRoleAndScopeForFiltersMock.mockResolvedValue({ role: 'ADMIN', whereClause: {} });
      getFilterOptionsMock.mockRejectedValue(new Error('DB error'));

      const req = createReq();
      const res = createRes();

      await getFilterOptions(req, res);

      expect(loggerErrorMock).toHaveBeenCalledWith('Error getting filter options', {
        field_name: 'ASM',
        error: 'DB error',
        stack: expect.any(String),
        requestId: 'req-1',
      });
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'DB error',
        500,
        'INTERNAL_SERVER_ERROR',
        'req-1',
        req
      );
    });

    test('returns 400 INVALID_DIVISION_INPUT when division receives non-numeric input', async () => {
      const { getFilterOptions } = await importController();
      const dbError = new Error('invalid input syntax for type integer: "ACUTE 1"');
      dbError.original = { code: '22P02' };
      getFilterOptionsMock.mockRejectedValue(dbError);

      const req = createReq({
        filterParams: {
          field_name: 'division',
          bodyFilters: { month: 'current_month' },
        },
      });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(loggerWarnMock).toHaveBeenCalledWith(
        'Filter options: invalid division input (expected numeric codes)',
        {
          field_name: 'division',
          userEmail: 'user@test.com',
          requestId: 'req-1',
        }
      );
      expect(loggerErrorMock).not.toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Division filter expects numeric division codes. Please use valid division codes from the filter options.',
        400,
        'INVALID_DIVISION_INPUT',
        'req-1',
        req
      );
    });

    test('returns 400 INVALID_DIVISION_INPUT when error message contains invalid integer syntax (no original.code)', async () => {
      const { getFilterOptions } = await importController();
      getFilterOptionsMock.mockRejectedValue(
        new Error('invalid input syntax for type integer: "ACUTE 1"')
      );

      const req = createReq({
        filterParams: {
          field_name: 'cluster',
          bodyFilters: { month: 'current_month', division: ['ACUTE 1'] },
        },
      });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(loggerWarnMock).toHaveBeenCalledWith(
        'Filter options: invalid division input (expected numeric codes)',
        {
          field_name: 'cluster',
          userEmail: 'user@test.com',
          requestId: 'req-1',
        }
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Division filter expects numeric division codes. Please use valid division codes from the filter options.',
        400,
        'INVALID_DIVISION_INPUT',
        'req-1',
        req
      );
    });

    test('uses generic message when error has no message', async () => {
      const { getFilterOptions } = await importController();
      getRoleAndScopeForFiltersMock.mockResolvedValue({ role: 'ADMIN', whereClause: {} });
      getFilterOptionsMock.mockRejectedValue(new Error());

      const req = createReq();
      const res = createRes();

      await getFilterOptions(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'An error occurred while retrieving filter options',
        500,
        'INTERNAL_SERVER_ERROR',
        'req-1',
        req
      );
    });

    test('handles missing filterParams - returns 403 when field_name is empty', async () => {
      const { getFilterOptions } = await importController();

      const req = createReq({
        filterParams: {
          field_name: '',
          search_value: '',
          bodyFilters: { month: 'current_month' },
        },
      });
      const res = createRes();

      await getFilterOptions(req, res);

      expect(getFilterOptionsMock).not.toHaveBeenCalled();
      expect(auditLogMock).toHaveBeenCalledWith(
        'FORBIDDEN',
        expect.stringContaining('attempted to access field')
      );
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'User is not authorized to access this filter field.',
        403,
        'FORBIDDEN',
        'req-1',
        req
      );
    });
  });
});
