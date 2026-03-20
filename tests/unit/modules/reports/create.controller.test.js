import { jest } from '@jest/globals';

const CONTROLLER_PATH = '../../../../src/modules/reports/controllers/create.controller.js';

describe('reports/create.controller executeReport', () => {
  let successResponseMock;
  let errorResponseMock;
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let createLogMock;
  let updateLogMock;
  let executeReportServiceMock;
  let getSiteSettingsMock;
  let auditLogMock;
  let getAdminPositionFromEmailMock;
  let getPositionFromEmailMock;
  let reportMasterFindOneMock;
  let userGroupReportMappingFindOneMock;

  const importController = async () => {
    jest.resetModules();

    successResponseMock = jest.fn((res, data, status) => ({
      res,
      data,
      status,
    }));
    errorResponseMock = jest.fn((res, message, status, code) => ({
      res,
      message,
      status,
      code,
    }));
    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();
    createLogMock = jest.fn().mockResolvedValue('log-1');
    updateLogMock = jest.fn().mockResolvedValue(undefined);
    executeReportServiceMock = jest.fn();
    getSiteSettingsMock = jest.fn().mockResolvedValue({ data: [] });
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    getAdminPositionFromEmailMock = jest.fn().mockResolvedValue(null);
    getPositionFromEmailMock = jest.fn().mockResolvedValue({ role: 'ASM', territory: 'T1' });
    reportMasterFindOneMock = jest.fn();
    userGroupReportMappingFindOneMock = jest.fn();

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));

    jest.unstable_mockModule(
      '../../../../src/services/execute-reports-request-log.service.js',
      () => ({
        createExecuteReportRequestLog: createLogMock,
        updateExecuteReportRequestLog: updateLogMock,
      })
    );

    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    jest.unstable_mockModule('../../../../src/modules/reports/services/reports.service.js', () => ({
      executeReport: executeReportServiceMock,
    }));

    jest.unstable_mockModule(
      '../../../../src/modules/site-settings/services/site-setting.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/reports/services/astra-report.service.js',
      () => ({
        getAdminPositionFromEmail: getAdminPositionFromEmailMock,
        getPositionFromEmail: getPositionFromEmailMock,
      })
    );

    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: {
        log: auditLogMock,
      },
    }));

    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      __esModule: true,
      default: {
        ReportMaster: {
          findOne: reportMasterFindOneMock,
        },
        UserGroupReportMapping: {
          findOne: userGroupReportMappingFindOneMock,
        },
      },
    }));

    const module = await import(CONTROLLER_PATH);
    return module.executeReport;
  };

  const createMockRes = () => {
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    return res;
  };

  test('returns 400 when email header is missing or empty', async () => {
    const executeReport = await importController();

    const req = {
      headers: {},
      body: {},
      requestId: 'req-1',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      'req-1',
      req
    );
  });

  test('returns 400 when email header is invalid format', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'not-an-email' },
      body: {},
      requestId: 'req-2',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header must be a valid email address',
      400,
      'VALIDATION_ERROR',
      'req-2',
      req
    );
  });

  test('returns 400 when body is not an object', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: null,
      requestId: 'req-3',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Request body must be an object',
      400,
      'VALIDATION_ERROR',
      'req-3',
      req
    );
  });

  test('returns 400 when report_key is missing', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: { filters: { month: 'current_month' } },
      requestId: 'req-rk-miss',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'report_key is required in request body',
      400,
      'VALIDATION_ERROR',
      'req-rk-miss',
      req
    );
  });

  test('returns 400 when report_key is not a string', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 123, filters: { month: 'current_month' } },
      requestId: 'req-rk-num',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'report_key must be a string',
      400,
      'VALIDATION_ERROR',
      'req-rk-num',
      req
    );
  });

  test('returns 400 when report_key is empty after trim', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: '   ', filters: { month: 'current_month' } },
      requestId: 'req-rk-empty',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'report_key cannot be empty',
      400,
      'VALIDATION_ERROR',
      'req-rk-empty',
      req
    );
  });

  test('returns 400 when filters is undefined', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report' },
      requestId: 'req-filt-undef',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'filters object is required in request body',
      400,
      'VALIDATION_ERROR',
      'req-filt-undef',
      req
    );
  });

  test('returns 400 when filters is not an object', async () => {
    const executeReport = await importController();

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: [] },
      requestId: 'req-filt-arr',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'filters must be an object',
      400,
      'VALIDATION_ERROR',
      'req-filt-arr',
      req
    );
  });

  test('returns 400 when month filter is null or empty', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({ data: [] });
    reportMasterFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: '' } },
      requestId: 'req-month-empty',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'month filter cannot be null or empty',
      400,
      'VALIDATION_ERROR',
      'req-month-empty',
      req
    );
  });

  test('returns 400 when month filter is not a string', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({ data: [] });
    reportMasterFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: 123 } },
      requestId: 'req-month-num',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'month filter must be a string',
      400,
      'VALIDATION_ERROR',
      'req-month-num',
      req
    );
  });

  test('returns 400 when month filter is empty after trim', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({ data: [] });
    reportMasterFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: '   ' } },
      requestId: 'req-month-trim',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'month filter cannot be empty',
      400,
      'VALIDATION_ERROR',
      'req-month-trim',
      req
    );
  });

  test('returns 400 when month filter has invalid characters', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: {
          month: 'invalid-month#',
        },
      },
      requestId: 'req-4',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Month filter contains invalid characters. Only alphanumeric characters and underscores are allowed',
      400,
      'VALIDATION_ERROR',
      'req-4',
      req
    );
  });

  test('returns 400 when month filter value is not allowed', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: {
          month: 'unknown_month',
        },
      },
      requestId: 'req-5',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid month filter value.',
      400,
      'VALIDATION_ERROR',
      'req-5',
      req
    );
  });

  test('returns combined errors when month filter value is not allowed and report_key is invalid', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });

    // Simulate invalid / unsupported report_key
    reportMasterFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'invalid_report_key',
        filters: {
          month: 'unknown_month',
        },
      },
      requestId: 'req-5b',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid month filter and report key value.',
      400,
      'VALIDATION_ERROR',
      'req-5b',
      req
    );

    // Ensure both month filter and report_key issues are captured in logged payload
    expect(updateLogMock).toHaveBeenCalled();
    const lastLogCall = updateLogMock.mock.calls[updateLogMock.mock.calls.length - 1][0];
    const details = lastLogCall.responseBody.error.details;

    expect(details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'filters.month' }),
        expect.objectContaining({
          field: 'report_key',
          message: "Invalid report key value: 'invalid_report_key'",
          type: 'INVALID_REPORT_TYPE',
        }),
      ])
    );
  });

  test('returns 400 when report_key is not in report_master', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });
    reportMasterFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'nonexistent_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-invalid-rk',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      "Invalid report key value: 'nonexistent_report'",
      400,
      'INVALID_REPORT_TYPE',
      'req-invalid-rk',
      req
    );

    expect(updateLogMock).toHaveBeenCalled();
    const lastLogCall = updateLogMock.mock.calls[updateLogMock.mock.calls.length - 1][0];
    expect(lastLogCall.responseBody.error.details).toEqual([
      {
        field: 'report_key',
        message: "Invalid report key value: 'nonexistent_report'",
        type: 'INVALID_REPORT_TYPE',
      },
    ]);
  });

  test('returns 500 when ReportMaster.findOne throws', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });
    reportMasterFindOneMock.mockRejectedValue(new Error('Database connection error'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-db-err',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Error validating report_key against report configuration',
      500,
      'INTERNAL_ERROR',
      'req-db-err',
      req
    );
  });

  test('logResponseAsync does not block when updateExecuteReportRequestLog rejects', async () => {
    const executeReport = await importController();

    updateLogMock.mockRejectedValueOnce(new Error('log update failed'));

    const req = {
      headers: {},
      body: {},
      requestId: 'req-log',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      'req-log',
      req
    );
    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to update execute report request log', {
      logId: 'log-1',
      error: 'log update failed',
    });
  });

  test('returns 403 when user is not authorized via UserGroupReportMapping', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue(null);

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-6',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'User is not authorized to access this report.',
      403,
      'FORBIDDEN',
      'req-6',
      req
    );
  });

  test('returns 401 when role cannot be resolved', async () => {
    const executeReport = await importController();

    getAdminPositionFromEmailMock.mockResolvedValue(null);
    getPositionFromEmailMock.mockResolvedValue(null);

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-no-role',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'User is not authorized to access reports.',
      401,
      'UNAUTHORIZED',
      'req-no-role',
      req
    );
  });

  test('uses admin role when getAdminPositionFromEmail returns role', async () => {
    const executeReport = await importController();

    getAdminPositionFromEmailMock.mockResolvedValue({
      role: 'ADMIN',
      territory: 'T1',
    });
    getPositionFromEmailMock.mockResolvedValue(null);

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ADMIN',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      fileName: 'report.xlsx',
      sharepointUrl: 'https://sharepoint/file',
      job_id: 'job-123',
    });

    const req = {
      headers: { email: 'admin@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-admin',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).toHaveBeenCalled();
    expect(getAdminPositionFromEmailMock).toHaveBeenCalledWith('admin@example.com');
  });

  test('returns fast path success response when data is available', async () => {
    const executeReport = await importController();

    const today = new Date();
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: today.toISOString(),
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      fileName: 'report.xlsx',
      sharepointUrl: 'https://sharepoint/file',
      job_id: 'job-123',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-7',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).toHaveBeenCalled();
    const [, payload] = successResponseMock.mock.calls[0];
    expect(payload).toMatchObject({
      report_key: 'astra_report',
      job_id: 'job-123',
      is_data_available: true,
    });
  });

  test('returns 404 when completed but is_data_available is false', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: false,
      executionType: 'FAST',
      job_id: 'job-456',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-404',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'NO_DATA_FOUND',
          // Controller currently returns a more descriptive message that starts with this text
          message: expect.stringContaining('Report data is not available'),
        }),
      })
    );
  });

  test('returns 422 when slow path is selected (unprocessable entity)', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'PENDING',
      executionType: 'SLOW',
      job_id: 'job-slow',
      file_name: null,
      sharepoint_url: null,
      is_data_available: false,
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-slow',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: {
          message:
            'Thanks for your patience—this report is taking a bit longer to generate as we process the data. We’ll let you know as soon as it’s ready.',
          code: 'UNPROCESSABLE_ENTITY',
        },
        data: expect.objectContaining({
          report_key: 'astra_report',
          execution_type: 'SLOW',
          job_id: 'job-slow',
        }),
      })
    );
  });

  test('auditService.log reject for SLOW_PATH_SELECTED is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'PENDING',
      executionType: 'SLOW',
      job_id: 'job-slow',
      file_name: null,
      sharepoint_url: null,
      is_data_available: false,
    });
    auditLogMock.mockRejectedValue(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-slow-audit',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event SLOW_PATH_SELECTED', {
      error: 'audit failed',
    });
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'UNPROCESSABLE_ENTITY' }),
      })
    );
  });

  test('returns 401 in catch when error message includes hierarchy text', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    getAdminPositionFromEmailMock.mockResolvedValue(null);
    getPositionFromEmailMock.mockResolvedValue({ role: 'ASM', territory: 'T1' });

    userGroupReportMappingFindOneMock.mockImplementation(() => {
      throw new Error('Unable to identify the role for user. Please contact your administrator.');
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-401',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'User is not authorized to access reports.',
      401,
      'UNAUTHORIZED',
      'req-catch-401',
      req
    );
  });

  test('returns 400 in catch when validation-style error is thrown', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('report_key is required'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-400',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'report_key is required',
      400,
      'VALIDATION_ERROR',
      'req-catch-400',
      req
    );
  });

  test('auditService.log reject for INVALID_REQUEST is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('report_key is required'));
    auditLogMock.mockRejectedValue(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-invalid-req',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event INVALID_REQUEST', {
      error: 'audit failed',
    });
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'report_key is required',
      400,
      'VALIDATION_ERROR',
      'req-catch-invalid-req',
      req
    );
  });

  test('returns 503 in catch when database connection error', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Database connection error'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-503',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Database connection error',
      503,
      'DATABASE_ERROR',
      'req-catch-503',
      req
    );
  });

  test('returns 500 in catch for unexpected error', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Something broke'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-500',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'An unexpected error occurred while processing your report request. Please try again later.',
      500,
      'INTERNAL_ERROR',
      'req-catch-500',
      req
    );
  });

  test('returns 500 and uses message when error already contains "An unexpected error occurred"', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(
      new Error('An unexpected error occurred in service')
    );

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-500-msg',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'An unexpected error occurred in service',
      500,
      'INTERNAL_ERROR',
      'req-catch-500-msg',
      req
    );
  });

  test('auditService.log reject for FAST_PATH_JOB_COMPLETED is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-fast-audit',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Failed to log audit event FAST_PATH_JOB_COMPLETED',
      { error: 'audit failed' }
    );
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('auditService.log reject for CACHE_PATH_JOB_COMPLETED is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'CACHE',
      job_id: 'job-1',
    });
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-cache-audit',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Failed to log audit event CACHE_PATH_JOB_COMPLETED',
      { error: 'audit failed' }
    );
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('returns 400 with INVALID_REPORT_TYPE when error message includes Unsupported report_id', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Unsupported report_id'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-unsupported',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Unsupported report_id',
      400,
      'INVALID_REPORT_TYPE',
      'req-unsupported',
      req
    );
  });

  test('auditService.log reject in catch for API_FAILURE is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Export job failed'));
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-api',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event API_FAILURE', {
      error: 'audit failed',
    });
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Export job failed',
      400,
      'EXPORT_JOB_ERROR',
      'req-catch-api',
      req
    );
  });

  test('auditService.log reject in catch for DATABASE_ERROR is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Database connection error'));
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-db',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event API_FAILURE', {
      error: 'audit failed',
    });
  });

  test('auditService.log reject in catch for INTERNAL_ERROR is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockRejectedValue(new Error('Something broke'));
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-internal',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event INTERNAL_ERROR', {
      error: 'audit failed',
    });
  });

  test('loadAllowedMonthFilterKeys uses default when array has no valid filter_option_key', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [{ key: 'available_filters', value: '[]' }],
    });
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: 'current_month' } },
      requestId: 'req-empty-keys',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).toHaveBeenCalled();
  });

  test('loadAllowedMonthFilterKeys uses cache on second call in same process', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });

    const req1 = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: 'current_month' } },
      requestId: 'req-cache-1',
      originalUrl: '/api/v1/reports/execute',
    };
    const req2 = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: 'current_month' } },
      requestId: 'req-cache-2',
      originalUrl: '/api/v1/reports/execute',
    };
    const res1 = createMockRes();
    const res2 = createMockRes();

    await executeReport(req1, res1);
    await executeReport(req2, res2);

    expect(successResponseMock).toHaveBeenCalledTimes(2);
    expect(getSiteSettingsMock).toHaveBeenCalledTimes(1);
  });

  test('loadAllowedMonthFilterKeys uses default when parsed is not array', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [{ key: 'available_filters', value: '{}' }],
    });
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: { report_key: 'astra_report', filters: { month: 'current_month' } },
      requestId: 'req-non-arr',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).toHaveBeenCalled();
  });

  test('auditService.log reject for EMAIL_HEADER_MISSING is caught and logged', async () => {
    const executeReport = await importController();

    auditLogMock.mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: {},
      body: {},
      requestId: 'req-audit-email',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event EMAIL_HEADER_MISSING', {
      error: 'audit failed',
    });
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      'req-audit-email',
      req
    );
  });

  test('auditService.log reject for INVALID_EMAIL_FORMAT is caught and logged', async () => {
    const executeReport = await importController();

    auditLogMock.mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'invalid' },
      body: {},
      requestId: 'req-audit-format',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event INVALID_EMAIL_FORMAT', {
      error: 'audit failed',
    });
  });

  test('returns 200 with CACHE execution type and logs CACHE_PATH_JOB_COMPLETED', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'CACHE',
      fileName: 'report.xlsx',
      sharepointUrl: 'https://sharepoint/file',
      job_id: 'job-cache',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-cache-path',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(successResponseMock).toHaveBeenCalled();
    expect(auditLogMock).toHaveBeenCalledWith(
      'CACHE_PATH_JOB_COMPLETED',
      expect.stringContaining('cache path')
    );
  });

  test('auditService.log reject for UNAUTHORIZED_ACCESS is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue(null);
    auditLogMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-audit-403',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event UNAUTHORIZED_ACCESS', {
      error: 'audit failed',
    });
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'User is not authorized to access this report.',
      403,
      'FORBIDDEN',
      'req-audit-403',
      req
    );
  });

  test('auditService.log reject in catch block for UNAUTHORIZED is caught and logged', async () => {
    const executeReport = await importController();

    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    getAdminPositionFromEmailMock.mockResolvedValue(null);
    getPositionFromEmailMock.mockResolvedValue(null);
    auditLogMock.mockRejectedValue(new Error('audit failed'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-catch-audit',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to log audit event UNAUTHORIZED_ACCESS', {
      error: 'audit failed',
    });
  });

  test('loadAllowedMonthFilterKeys uses default when getSiteSettings returns invalid JSON', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [{ key: 'available_filters', value: 'not valid json {{{' }],
    });
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-parse',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Failed to parse available_filters from site_settings, using default month keys',
      expect.any(Object)
    );
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('loadAllowedMonthFilterKeys uses default when getSiteSettings throws', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockRejectedValue(new Error('Service unavailable'));
    reportMasterFindOneMock.mockResolvedValue({
      key: 'astra_report',
      title: 'Astra',
      last_gbq_data_sync_date: null,
    });
    userGroupReportMappingFindOneMock.mockResolvedValue({
      group_name: 'ASM',
      report_key: 'astra_report',
      is_active: true,
    });
    executeReportServiceMock.mockResolvedValue({
      status: 'COMPLETED',
      is_data_available: true,
      executionType: 'FAST',
      job_id: 'job-1',
    });

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'astra_report',
        filters: { month: 'current_month' },
      },
      requestId: 'req-load-err',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error loading allowed month filter keys from site_settings, using default',
      expect.any(Object)
    );
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('report_key validation throw during month filter error is logged and response still returned', async () => {
    const executeReport = await importController();

    getSiteSettingsMock.mockResolvedValue({
      data: [
        {
          key: 'available_filters',
          value: JSON.stringify([{ filter_option_key: 'current_month' }]),
        },
      ],
    });
    reportMasterFindOneMock.mockRejectedValueOnce(new Error('DB timeout'));

    const req = {
      headers: { email: 'user@example.com' },
      body: {
        report_key: 'bad_report',
        filters: { month: 'unknown_month' },
      },
      requestId: 'req-rk-throw',
      originalUrl: '/api/v1/reports/execute',
    };
    const res = createMockRes();

    await executeReport(req, res);

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error validating report_key during month filter validation',
      expect.objectContaining({
        reportKey: 'bad_report',
        error: 'DB timeout',
        requestId: 'req-rk-throw',
      })
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid month filter value.',
      400,
      'VALIDATION_ERROR',
      'req-rk-throw',
      req
    );
  });
});
