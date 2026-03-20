/**
 * Unit tests for materialized-view create.controller.js (createMaterializedView, refreshMaterializedView)
 */
import { jest } from '@jest/globals';

const CONTROLLER_PATH = '../../../../src/modules/materialized-view/controllers/create.controller.js';

describe('materialized-view create.controller', () => {
  let getOrCreateJobMock;
  let tryAcquireRunMock;
  let setCompletedMock;
  let setFailedMock;
  let getAstraReportDataRoleWiseMock;
  let refreshMaterializedViewsServiceMock;
  let seedAdminRequestCacheForReportsMock;
  let successResponseMock;
  let errorResponseMock;
  let consoleErrorSpy;

  const importController = async () => {
    jest.resetModules();
    getOrCreateJobMock = jest.fn().mockResolvedValue(undefined);
    tryAcquireRunMock = jest.fn().mockResolvedValue(true);
    setCompletedMock = jest.fn().mockResolvedValue(undefined);
    setFailedMock = jest.fn().mockResolvedValue(undefined);
    getAstraReportDataRoleWiseMock = jest.fn();
    refreshMaterializedViewsServiceMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    errorResponseMock = jest.fn((res, msg, status) => ({ res, msg, status }));
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/utils/astra-report.util.js', () => ({
      ASTRA_REPORT_ROLES: ['ASM', 'RSM'],
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-astra-report.service.js', () => ({
      getAstraReportDataRoleWise: getAstraReportDataRoleWiseMock,
      refreshMaterializedViewsService: refreshMaterializedViewsServiceMock,
    }));
    jest.unstable_mockModule('../../../../src/services/admin-cache-seed.service.js', () => ({
      seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/materialized-view/services/mv-jobs-control.service.js', () => ({
      getOrCreateJob: getOrCreateJobMock,
      tryAcquireRun: tryAcquireRunMock,
      setCompleted: setCompletedMock,
      setFailed: setFailedMock,
    }));

    return import(CONTROLLER_PATH);
  };

  afterEach(() => {
    consoleErrorSpy?.mockRestore();
  });

  describe('createMaterializedView', () => {
    test('returns 409 when tryAcquireRun returns false', async () => {
      const { createMaterializedView } = await importController();
      tryAcquireRunMock.mockResolvedValueOnce(false);

      const req = { requestId: 'req-1' };
      const res = {};

      await createMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'MV refresh already running for this report. Please try again later.',
        409,
        'CONFLICT',
        'req-1',
        req
      );
    });

    test('creates MV for each role and returns success', async () => {
      const { createMaterializedView } = await importController();
      getAstraReportDataRoleWiseMock
        .mockResolvedValueOnce({ success: true, message: 'OK', recordCount: 10 })
        .mockResolvedValueOnce({ success: true, message: 'OK', recordCount: 20 });

      const req = { requestId: 'req-2' };
      const res = {};

      await createMaterializedView(req, res);

      expect(getOrCreateJobMock).toHaveBeenCalledWith(
        expect.objectContaining({ reportKey: 'astra_report', cronName: 'refresh-astra-report-mv' })
      );
      expect(getAstraReportDataRoleWiseMock).toHaveBeenCalledWith('ASM');
      expect(getAstraReportDataRoleWiseMock).toHaveBeenCalledWith('RSM');
      expect(setCompletedMock).toHaveBeenCalledWith(
        expect.objectContaining({ reportKey: 'astra_report' })
      );
      expect(successResponseMock).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'All materialized views created successfully', roles: expect.any(Object) }),
        200,
        'req-2'
      );
    });

    test('uses recordCount fallback 0 when role result omits recordCount', async () => {
      const { createMaterializedView } = await importController();
      getAstraReportDataRoleWiseMock
        .mockResolvedValueOnce({ success: true, message: 'OK' })
        .mockResolvedValueOnce({ success: true, message: 'OK', recordCount: 2 });

      const req = { requestId: 'req-2b' };
      const res = {};

      await createMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalledWith(
        res,
        expect.objectContaining({
          roles: {
            ASM: { message: 'OK', recordCount: 0 },
            RSM: { message: 'OK', recordCount: 2 },
          },
        }),
        200,
        'req-2b'
      );
    });

    test('returns 500 and calls setFailed when getAstraReportDataRoleWise fails', async () => {
      const { createMaterializedView } = await importController();
      getAstraReportDataRoleWiseMock.mockResolvedValueOnce({ success: false, message: 'ASM failed' });

      const req = { requestId: 'req-3' };
      const res = {};

      await createMaterializedView(req, res);

      expect(setFailedMock).toHaveBeenCalledWith(
        expect.objectContaining({ reportKey: 'astra_report', errorMessage: 'ASM failed' })
      );
      expect(errorResponseMock).toHaveBeenCalledWith(res, 'ASM failed', 500, 'INTERNAL_ERROR', 'req-3', req);
    });

    test('catches unexpected error and returns 500', async () => {
      const { createMaterializedView } = await importController();
      getAstraReportDataRoleWiseMock.mockRejectedValueOnce(new Error('Unexpected'));

      const req = { requestId: 'req-4' };
      const res = {};

      await createMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalledWith('❌ Unexpected error creating materialized views:', expect.any(Error));
      expect(setFailedMock).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating materialized views',
        500,
        'INTERNAL_ERROR',
        'req-4',
        req
      );
    });
  });

  describe('refreshMaterializedView', () => {
    test('returns 409 when tryAcquireRun returns false', async () => {
      const { refreshMaterializedView } = await importController();
      tryAcquireRunMock.mockResolvedValueOnce(false);

      const req = { requestId: 'req-5' };
      const res = {};

      await refreshMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'MV refresh already running for this report. Please try again later.',
        409,
        'CONFLICT',
        'req-5',
        req
      );
    });

    test('calls refreshMaterializedViewsService and setCompleted then successResponse', async () => {
      const { refreshMaterializedView } = await importController();
      const data = { roles: {}, message: 'Refreshed' };
      refreshMaterializedViewsServiceMock.mockResolvedValueOnce(data);

      const req = { requestId: 'req-6' };
      const res = {};

      await refreshMaterializedView(req, res);

      expect(refreshMaterializedViewsServiceMock).toHaveBeenCalledWith({ calledFromCron: false });
      expect(setCompletedMock).toHaveBeenCalledWith(
        expect.objectContaining({ reportKey: 'astra_report' })
      );
      expect(successResponseMock).toHaveBeenCalledWith(res, data, 200, 'req-6');
    });

    test('when refreshMaterializedViewsService throws, calls setFailed and errorResponse', async () => {
      const { refreshMaterializedView } = await importController();
      refreshMaterializedViewsServiceMock.mockRejectedValueOnce(new Error('Refresh failed'));

      const req = { requestId: 'req-7' };
      const res = {};

      await refreshMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalledWith('❌ Error refreshing materialized views:', expect.any(Error));
      expect(setFailedMock).toHaveBeenCalledWith(
        expect.objectContaining({ reportKey: 'astra_report', errorMessage: 'Refresh failed' })
      );
      expect(errorResponseMock).toHaveBeenCalledWith(res, 'Refresh failed', 500, 'INTERNAL_ERROR', 'req-7', req);
    });

    test('uses default unexpected error message when thrown error message is empty', async () => {
      const { refreshMaterializedView } = await importController();
      refreshMaterializedViewsServiceMock.mockRejectedValueOnce({ message: '' });

      const req = { requestId: 'req-7b' };
      const res = {};

      await refreshMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error',
        500,
        'INTERNAL_ERROR',
        'req-7b',
        req
      );
    });

    test('when seedAdminRequestCacheForReports fails in background, logs error', async () => {
      const { refreshMaterializedView } = await importController();
      refreshMaterializedViewsServiceMock.mockResolvedValue({});
      seedAdminRequestCacheForReportsMock.mockRejectedValueOnce(new Error('Seed failed'));

      const req = { requestId: 'req-8' };
      const res = {};

      await refreshMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalled();
      await new Promise((r) => setImmediate(r));
      expect(consoleErrorSpy).toHaveBeenCalledWith('❌ Error seeding admin request cache after MV refresh:', expect.any(Error));
    });
  });
});
