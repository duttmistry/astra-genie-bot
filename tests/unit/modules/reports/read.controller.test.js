import { jest } from '@jest/globals';

const READ_CONTROLLER_PATH = '../../../../src/modules/reports/controllers/read.controller.js';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('reports/read.controller - getReportStatus', () => {
  let errorResponseMock;
  let successResponseMock;
  let loggerInfoMock;
  let loggerWarnMock;
  let auditLogMock;
  let getAuditEventMock;
  let getReportStatusServiceMock;
  let sanitizeEmailHeaderMock;
  let isValidUuidMock;

  const setupMocks = async () => {
    jest.resetModules();
    errorResponseMock = jest.fn((res, message, status, code) => ({ res, message, status, code }));
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    getAuditEventMock = jest.fn().mockReturnValue({ description_template: null });
    getReportStatusServiceMock = jest.fn();
    sanitizeEmailHeaderMock = jest.fn((v) => (v != null ? String(v).trim() : null));
    isValidUuidMock = jest.fn().mockReturnValue(true);

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, warn: loggerWarnMock, error: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));
    jest.unstable_mockModule('../../../../src/config/audit-events.config.js', () => ({
      getAuditEvent: getAuditEventMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/email.util.js', () => ({
      sanitizeEmailHeader: sanitizeEmailHeaderMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/validation.util.js', () => ({
      isValidUuid: isValidUuidMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/reports/services/reports.service.js', () => ({
      getReportStatus: getReportStatusServiceMock,
    }));

    const module = await import(READ_CONTROLLER_PATH);
    return module.getReportStatus;
  };

  const mockRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

  test('returns 400 when email header is missing', async () => {
    const getReportStatus = await setupMocks();
    const req = { headers: {}, params: { jobId: VALID_UUID }, requestId: 'r1' };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      'r1',
      req
    );
  });

  test('returns 400 when email header is invalid format', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('not-an-email');
    const req = {
      headers: { email: 'not-an-email' },
      params: { jobId: VALID_UUID },
      requestId: 'r2',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header must be a valid email address',
      400,
      'VALIDATION_ERROR',
      'r2',
      req
    );
  });

  test('returns 400 when jobId is empty and logs INVALID_REQUEST', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    const req = { headers: { email: 'user@example.com' }, params: { jobId: '' }, requestId: 'r3' };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'INVALID_REQUEST',
      'Invalid job id or malformed request'
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid parameters: jobId is required',
      400,
      'BAD_REQUEST',
      'r3',
      req
    );
  });

  test('returns 400 when jobId is invalid UUID format and logs INVALID_REQUEST', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    isValidUuidMock.mockReturnValue(false);
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: 'not-a-uuid' },
      requestId: 'r4',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'INVALID_REQUEST',
      'Invalid job id or malformed request'
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid jobId format: ' + 'not-a-uuid',
      400,
      'BAD_REQUEST',
      'r4',
      req
    );
  });

  test('returns 404 when job not found in table and logs REPORT_STATUS_NOT_FOUND', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportStatusServiceMock.mockResolvedValue({ success: false, message: 'No request found' });
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'r5',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'REPORT_STATUS_NOT_FOUND',
      `Report status not found for the given job id: ${VALID_UUID}`
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'No request found',
      404,
      'NO_DATA_FOUND',
      'r5',
      req
    );
  });

  test('returns 200 with response data when job found', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportStatusServiceMock.mockResolvedValue({
      success: true,
      job_id: VALID_UUID,
      report_key: 'daily_call_report',
      status: 'completed',
      payload: { email: 'user@example.com' },
      file_name: 'report.xlsx',
      sharepoint_url: null,
      updated_at: new Date(),
      reportMaster: { title: 'Daily Call Report' },
    });
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'r6',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('accepts user_email header when email is missing (fallback)', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockImplementation((v) => (v != null ? String(v).trim() : null));
    getReportStatusServiceMock.mockResolvedValue({
      success: true,
      job_id: VALID_UUID,
      report_key: 'daily_call_report',
      status: 'completed',
      payload: { email: 'user@example.com' },
      file_name: 'report.xlsx',
      sharepoint_url: null,
      updated_at: new Date(),
      reportMaster: { title: 'Daily Call Report' },
    });
    const req = {
      headers: { user_email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'r6b',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('returns 404 on catch and logs JOB_NOT_FOUND', async () => {
    const getReportStatus = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportStatusServiceMock.mockRejectedValue(new Error('DB error'));
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'r7',
    };
    const res = mockRes();
    await getReportStatus(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'JOB_NOT_FOUND',
      `Job id ${VALID_UUID} not found in the table`
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Job id not found in the table',
      404,
      'JOB_NOT_FOUND',
      'r7',
      req
    );
  });
});

describe('reports/read.controller - downloadReportFromJobID', () => {
  let errorResponseMock;
  let successResponseMock;
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let auditLogMock;
  let getAuditEventMock;
  let getReportForDownloadMock;
  let markPendingReportAsNotPendingMock;
  let sanitizeEmailHeaderMock;
  let isValidUuidMock;

  const setupMocks = async () => {
    jest.resetModules();
    errorResponseMock = jest.fn((res, message, status, code) => ({ res, message, status, code }));
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    getAuditEventMock = jest.fn().mockReturnValue({ description_template: null });
    getReportForDownloadMock = jest.fn();
    markPendingReportAsNotPendingMock = jest.fn().mockResolvedValue(undefined);
    sanitizeEmailHeaderMock = jest.fn((v) => (v != null ? String(v).trim() : null));
    isValidUuidMock = jest.fn().mockReturnValue(true);

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, warn: loggerWarnMock, error: loggerErrorMock },
    }));
    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));
    jest.unstable_mockModule('../../../../src/config/audit-events.config.js', () => ({
      getAuditEvent: getAuditEventMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/email.util.js', () => ({
      sanitizeEmailHeader: sanitizeEmailHeaderMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/validation.util.js', () => ({
      isValidUuid: isValidUuidMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/reports/services/reports.service.js', () => ({
      getReportForDownload: getReportForDownloadMock,
      markPendingReportAsNotPending: markPendingReportAsNotPendingMock,
    }));

    const module = await import(READ_CONTROLLER_PATH);
    return module.downloadReportFromJobID;
  };

  const mockRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

  test('returns 400 when email header is missing', async () => {
    const downloadReportFromJobID = await setupMocks();
    const req = { headers: {}, params: { jobId: VALID_UUID }, requestId: 'd1' };
    const res = mockRes();
    await downloadReportFromJobID(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header is required and cannot be empty',
      400,
      'VALIDATION_ERROR',
      'd1',
      req
    );
  });

  test('returns 400 when jobId is invalid UUID', async () => {
    const downloadReportFromJobID = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    isValidUuidMock.mockReturnValue(false);
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: 'bad-id' },
      requestId: 'd2',
    };
    const res = mockRes();
    await downloadReportFromJobID(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid jobId format: bad-id',
      400,
      'BAD_REQUEST',
      'd2',
      req
    );
  });

  test('returns 404 when job not found for download', async () => {
    const downloadReportFromJobID = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportForDownloadMock.mockResolvedValue({ success: false, message: 'No report found' });
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'd3',
    };
    const res = mockRes();
    await downloadReportFromJobID(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      expect.any(String),
      404,
      'NO_DATA_FOUND',
      'd3',
      req
    );
  });

  test('returns 200 with report data when job found', async () => {
    const downloadReportFromJobID = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportForDownloadMock.mockResolvedValue({
      success: true,
      job_id: VALID_UUID,
      report_key: 'daily_call_report',
      status: 'completed',
      payload: { email: 'user@example.com' },
      file_name: 'report.xlsx',
      sharepoint_url: null,
      updated_at: new Date(),
      reportMaster: { title: 'Daily Call Report' },
    });
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'd4',
    };
    const res = mockRes();
    await downloadReportFromJobID(req, res);
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('returns 500 on catch (internal server error)', async () => {
    const downloadReportFromJobID = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getReportForDownloadMock.mockRejectedValue(new Error('DB error'));
    const req = {
      headers: { email: 'user@example.com' },
      params: { jobId: VALID_UUID },
      requestId: 'd5',
    };
    const res = mockRes();
    await downloadReportFromJobID(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      expect.any(String),
      500,
      'INTERNAL_SERVER_ERROR',
      'd5',
      req
    );
  });
});

describe('reports/read.controller - getPendingReports (optional email)', () => {
  let errorResponseMock;
  let successResponseMock;
  let auditLogMock;
  let getAuditEventMock;
  let getSiteSettingsMock;
  let getPendingReportsServiceMock;
  let sanitizeEmailHeaderMock;

  const setupMocks = async () => {
    jest.resetModules();
    errorResponseMock = jest.fn((res, message, status, code) => ({ res, message, status, code }));
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    getAuditEventMock = jest.fn().mockReturnValue({ description_template: null });
    getSiteSettingsMock = jest
      .fn()
      .mockResolvedValue({ pending_report_requests_expiry_window: '7' });
    getPendingReportsServiceMock = jest.fn().mockResolvedValue([]);
    sanitizeEmailHeaderMock = jest.fn((v) => (v != null ? String(v).trim() : null));

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));
    jest.unstable_mockModule('../../../../src/config/audit-events.config.js', () => ({
      getAuditEvent: getAuditEventMock,
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );
    jest.unstable_mockModule('../../../../src/utils/email.util.js', () => ({
      sanitizeEmailHeader: sanitizeEmailHeaderMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/reports/services/reports.service.js', () => ({
      getPendingReports: getPendingReportsServiceMock,
    }));

    const module = await import(READ_CONTROLLER_PATH);
    return module.getPendingReports;
  };

  const mockRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

  test('returns 400 when email is provided but invalid format', async () => {
    const getPendingReports = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('invalid-email');
    const req = {
      headers: {
        email: 'invalid-email',
        from_date: '2024/01/01 00:00',
        to_date: '2024/01/07 23:59',
      },
      requestId: 'p1',
    };
    const res = mockRes();
    await getPendingReports(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Email header must be a valid email address',
      400,
      'VALIDATION_ERROR',
      'p1',
      req
    );
  });

  test('allows missing email and returns 404 when no pending reports', async () => {
    const getPendingReports = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue(null);
    getPendingReportsServiceMock.mockResolvedValue([]);
    const req = {
      headers: { from_date: '2024/01/01 00:00', to_date: '2024/01/07 23:59' },
      requestId: 'p2',
    };
    const res = mockRes();
    await getPendingReports(req, res);
    expect(getPendingReportsServiceMock).toHaveBeenCalledWith(
      undefined,
      expect.any(String),
      expect.any(String),
      false
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'No pending reports found',
      404,
      'NO_DATA_FOUND',
      'p2',
      req
    );
  });

  test('returns 200 when pending reports exist with valid email provided', async () => {
    const getPendingReports = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue('user@example.com');
    getPendingReportsServiceMock.mockResolvedValue([
      {
        report_key: 'daily_call_report',
        job_id: VALID_UUID,
        status: 'completed',
        payload: { email: 'user@example.com' },
        file_name: 'report.xlsx',
        sharepoint_url: null,
        updated_at: new Date(),
        reportMaster: { title: 'Daily Call' },
      },
    ]);
    const req = {
      headers: {
        email: 'user@example.com',
        from_date: '2024/01/01 00:00',
        to_date: '2024/01/07 23:59',
      },
      requestId: 'p3a',
    };
    const res = mockRes();
    await getPendingReports(req, res);
    expect(getPendingReportsServiceMock).toHaveBeenCalledWith(
      'user@example.com',
      expect.any(String),
      expect.any(String),
      false
    );
    expect(successResponseMock).toHaveBeenCalled();
  });

  test('returns 200 when pending reports exist with optional email (no email)', async () => {
    const getPendingReports = await setupMocks();
    sanitizeEmailHeaderMock.mockReturnValue(null);
    getPendingReportsServiceMock.mockResolvedValue([
      {
        report_key: 'daily_call_report',
        job_id: VALID_UUID,
        status: 'completed',
        payload: { email: 'user@example.com' },
        file_name: 'report.xlsx',
        sharepoint_url: null,
        updated_at: new Date(),
        reportMaster: { title: 'Daily Call' },
      },
    ]);
    const req = {
      headers: { from_date: '2024/01/01 00:00', to_date: '2024/01/07 23:59' },
      requestId: 'p3',
    };
    const res = mockRes();
    await getPendingReports(req, res);
    expect(successResponseMock).toHaveBeenCalled();
  });
});

describe('reports/read.controller - fetchReports', () => {
  const VALID_UUID_2 = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

  let errorResponseMock;
  let successResponseMock;
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let auditLogMock;
  let markPendingReportsAsNotPendingBulkMock;
  let isValidUuidMock;

  const setupMocks = async () => {
    jest.resetModules();
    errorResponseMock = jest.fn((res, message, status, code) => ({ res, message, status, code }));
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();
    auditLogMock = jest.fn().mockResolvedValue(undefined);
    markPendingReportsAsNotPendingBulkMock = jest
      .fn()
      .mockResolvedValue({ success: true, updatedCount: 0 });
    isValidUuidMock = jest.fn().mockImplementation((id) => {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      return id && typeof id === 'string' && uuidRegex.test(id.trim());
    });

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, warn: loggerWarnMock, error: loggerErrorMock },
    }));
    jest.unstable_mockModule('../../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));
    jest.unstable_mockModule('../../../../src/utils/validation.util.js', () => ({
      isValidUuid: isValidUuidMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/reports/services/reports.service.js', () => ({
      markPendingReportsAsNotPendingBulk: markPendingReportsAsNotPendingBulkMock,
    }));

    const module = await import(READ_CONTROLLER_PATH);
    return module.fetchReports;
  };

  const mockRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

  test('returns 400 when job_ids is missing', async () => {
    const fetchReports = await setupMocks();
    const req = { body: {}, requestId: 'f1' };
    const res = mockRes();
    await fetchReports(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'INVALID_PARAMETERS',
      'job_ids must be a non-empty array'
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid parameters: job_ids is required and must be a non-empty array',
      400,
      'BAD_REQUEST',
      'f1',
      req
    );
  });

  test('returns 400 when job_ids is empty array', async () => {
    const fetchReports = await setupMocks();
    const req = { body: { job_ids: [], status: 'InProgress' }, requestId: 'f2' };
    const res = mockRes();
    await fetchReports(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid parameters: job_ids is required and must be a non-empty array',
      400,
      'BAD_REQUEST',
      'f2',
      req
    );
  });

  test('returns 400 when job_ids is not an array', async () => {
    const fetchReports = await setupMocks();
    const req = { body: { job_ids: 'not-array', status: 'InProgress' }, requestId: 'f3' };
    const res = mockRes();
    await fetchReports(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid parameters: job_ids is required and must be a non-empty array',
      400,
      'BAD_REQUEST',
      'f3',
      req
    );
  });

  test('returns 400 when job_ids contains invalid UUIDs', async () => {
    const fetchReports = await setupMocks();
    isValidUuidMock.mockImplementation((id) => id === VALID_UUID);
    const req = {
      body: { job_ids: [VALID_UUID, 'bad-uuid', 'another-bad'], status: 'InProgress' },
      requestId: 'f4',
    };
    const res = mockRes();
    await fetchReports(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'INVALID_PARAMETERS',
      expect.stringContaining('Invalid job id format')
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Invalid job_id format: all job_ids must be valid UUIDs',
      400,
      'BAD_REQUEST',
      'f4',
      req
    );
  });

  test('returns 200 with updatedCount 0 when status is not InProgress', async () => {
    const fetchReports = await setupMocks();
    const req = {
      body: { job_ids: [VALID_UUID], status: 'Completed' },
      requestId: 'f5',
    };
    const res = mockRes();
    await fetchReports(req, res);
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { updatedCount: 0, message: 'No update performed - status is not InProgress' },
      200,
      'f5',
      req,
      'Fetch completed'
    );
    expect(markPendingReportsAsNotPendingBulkMock).not.toHaveBeenCalled();
  });

  test('returns 200 with updatedCount 0 when status is missing', async () => {
    const fetchReports = await setupMocks();
    const req = { body: { job_ids: [VALID_UUID] }, requestId: 'f6' };
    const res = mockRes();
    await fetchReports(req, res);
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { updatedCount: 0, message: 'No update performed - status is not InProgress' },
      200,
      'f6',
      req,
      'Fetch completed'
    );
    expect(markPendingReportsAsNotPendingBulkMock).not.toHaveBeenCalled();
  });

  test('returns 200 and calls markPendingReportsAsNotPendingBulk when status is InProgress', async () => {
    const fetchReports = await setupMocks();
    markPendingReportsAsNotPendingBulkMock.mockResolvedValue({ success: true, updatedCount: 2 });
    const req = {
      body: { job_ids: [VALID_UUID, VALID_UUID_2], status: 'InProgress' },
      requestId: 'f7',
    };
    const res = mockRes();
    await fetchReports(req, res);
    expect(markPendingReportsAsNotPendingBulkMock).toHaveBeenCalledWith([VALID_UUID, VALID_UUID_2]);
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { updatedCount: 2 },
      200,
      'f7',
      req,
      'Reports fetch completed successfully'
    );
  });

  test('accepts status InProgress case-insensitively (inprogress)', async () => {
    const fetchReports = await setupMocks();
    markPendingReportsAsNotPendingBulkMock.mockResolvedValue({ success: true, updatedCount: 1 });
    const req = {
      body: { job_ids: [VALID_UUID], status: 'inprogress' },
      requestId: 'f8',
    };
    const res = mockRes();
    await fetchReports(req, res);
    expect(markPendingReportsAsNotPendingBulkMock).toHaveBeenCalledWith([VALID_UUID]);
    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      { updatedCount: 1 },
      200,
      'f8',
      req,
      'Reports fetch completed successfully'
    );
  });

  test('returns 500 on catch when service throws', async () => {
    const fetchReports = await setupMocks();
    markPendingReportsAsNotPendingBulkMock.mockRejectedValue(new Error('DB connection failed'));
    const req = {
      body: { job_ids: [VALID_UUID], status: 'InProgress' },
      requestId: 'f9',
    };
    const res = mockRes();
    await fetchReports(req, res);
    expect(auditLogMock).toHaveBeenCalledWith(
      'INTERNAL_SERVER_ERROR',
      'Fetch reports failed: DB connection failed'
    );
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      expect.any(String),
      500,
      'INTERNAL_SERVER_ERROR',
      'f9',
      req
    );
  });
});
