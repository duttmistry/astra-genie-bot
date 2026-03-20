import { jest } from '@jest/globals';

const CONTROLLER_PATH =
  '../../../../src/modules/materialized-view/controllers/reports.controller.js';

describe('materialized-view/reports.controller', () => {
  let successResponseMock;
  let errorResponseMock;
  let createSampleAndPromoReportMVMock;
  let createDailyCallDetailReportMVMock;
  let createCallAndRcpaStatusReportMVMock;
  let createHcpMastersS3MVMock;
  let createKpiColumnsMaterializedViewMock;
  let getAstraReportDataRoleWiseMock;
  let seedAdminRequestCacheForReportsMock;
  let consoleErrorSpy;

  const importController = async () => {
    jest.resetModules();

    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    errorResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    createSampleAndPromoReportMVMock = jest.fn();
    createDailyCallDetailReportMVMock = jest.fn();
    createCallAndRcpaStatusReportMVMock = jest.fn();
    createHcpMastersS3MVMock = jest.fn();
    createKpiColumnsMaterializedViewMock = jest.fn();
    getAstraReportDataRoleWiseMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn().mockResolvedValue(undefined);

    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-sample-and-promo-report.service.js',
      () => ({
        createSampleAndPromoReportMV: createSampleAndPromoReportMVMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-sample-and-promo-report-s3.service.js',
      () => ({
        createSampleAndPromoReportS3MV: createSampleAndPromoReportMVMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-daily-call-detail-report.service.js',
      () => ({
        createDailyCallDetailReportMV: createDailyCallDetailReportMVMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-daily-call-detail-report-s3.service.js',
      () => ({
        createDailyCallDetailReportS3MV: createDailyCallDetailReportMVMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report.service.js',
      () => ({
        createCallAndRcpaStatusReportMV: createCallAndRcpaStatusReportMVMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-call-and-rcpa-status-report-s3.service.js',
      () => ({
        createCallAndRcpaStatusReportS3MV: createCallAndRcpaStatusReportMVMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-hcp-masters-s3.service.js',
      () => ({
        createHcpMastersS3MV: createHcpMastersS3MVMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-astra-report.service.js',
      () => ({
        createKpiColumnsMaterializedView: createKpiColumnsMaterializedViewMock,
        getAstraReportDataRoleWise: getAstraReportDataRoleWiseMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-astra-report-s3.service.js',
      () => ({
        createKpiColumnsMaterializedViewFromS3: createKpiColumnsMaterializedViewMock,
        getAstraReportS3DataRoleWise: getAstraReportDataRoleWiseMock,
      })
    );
    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-campaign-report-s3.service.js',
      () => ({
        createCampaignReportS3MV: jest.fn().mockResolvedValue({ success: true }),
      })
    );

    jest.unstable_mockModule(
      '../../../../src/utils/astra-report.util.js',
      () => ({
        ASTRA_REPORT_ROLES: ['ASM', 'RSM'],
        resolveMVName: jest.fn((role) => `mv_astra_${role.toLowerCase()}`),
        resolveS3MVName: jest.fn((role) => `mv_astra_${role.toLowerCase()}_s3`),
      })
    );

    jest.unstable_mockModule(
      '../../../../src/services/admin-cache-seed.service.js',
      () => ({
        seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
      })
    );

    jest.unstable_mockModule(
      '../../../../src/modules/materialized-view/services/mv-jobs-control.service.js',
      () => ({
        getOrCreateJob: jest.fn().mockResolvedValue(undefined),
        tryAcquireRun: jest.fn().mockResolvedValue(true),
        setCompleted: jest.fn().mockResolvedValue(undefined),
        setFailed: jest.fn().mockResolvedValue(undefined),
      })
    );

    const mod = await import(CONTROLLER_PATH);
    return mod;
  };

  const createMockRes = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  afterEach(() => {
    if (consoleErrorSpy) {
      consoleErrorSpy.mockRestore();
    }
  });

  describe('createAstraReportMaterializedView', () => {
    test('returns success when all roles succeed and seeds admin cache in background', async () => {
      const { createAstraReportMaterializedView } = await importController();

      createKpiColumnsMaterializedViewMock.mockResolvedValue(undefined);
      getAstraReportDataRoleWiseMock
        .mockResolvedValueOnce({
          success: true,
          message: 'ASM MV created',
          recordCount: 10,
        })
        .mockResolvedValueOnce({
          success: true,
          message: 'RSM MV created',
          recordCount: 5,
        });

      const req = { requestId: 'req-1' };
      const res = createMockRes();

      const result = await createAstraReportMaterializedView(req, res);

      expect(createKpiColumnsMaterializedViewMock).toHaveBeenCalledTimes(1);
      expect(getAstraReportDataRoleWiseMock).toHaveBeenCalledTimes(2);
      expect(successResponseMock).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 200 }));

      // Allow background Promise to run
      await Promise.resolve();

      expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['astra_report']);
    });

    test('returns errorResponse when a role result is not successful', async () => {
      const { createAstraReportMaterializedView } = await importController();

      createKpiColumnsMaterializedViewMock.mockResolvedValue(undefined);
      getAstraReportDataRoleWiseMock.mockResolvedValueOnce({
        success: false,
        message: 'ASM failed',
      });

      const req = { requestId: 'req-2' };
      const res = createMockRes();

      const result = await createAstraReportMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'ASM failed',
        500,
        'INTERNAL_ERROR',
        'req-2',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });

    test('handles unexpected errors and returns generic errorResponse', async () => {
      const { createAstraReportMaterializedView } = await importController();

      createKpiColumnsMaterializedViewMock.mockRejectedValue(new Error('Unexpected'));

      const req = { requestId: 'req-3' };
      const res = createMockRes();

      const result = await createAstraReportMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating materialized views',
        500,
        'INTERNAL_ERROR',
        'req-3',
        expect.anything()
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });
  });

  describe('createSampleAndPromoReportMaterializedView', () => {
    test('returns success and seeds cache when MV creation succeeds', async () => {
      const { createSampleAndPromoReportMaterializedView } = await importController();

      createSampleAndPromoReportMVMock.mockResolvedValue({
        success: true,
        message: 'Sample MV created',
        recordCount: 7,
      });

      const req = { requestId: 'req-4' };
      const res = createMockRes();

      const result = await createSampleAndPromoReportMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 200 }));

      await Promise.resolve();
      expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['sample_and_promo']);
    });

    test('returns errorResponse when MV creation fails', async () => {
      const { createSampleAndPromoReportMaterializedView } = await importController();

      createSampleAndPromoReportMVMock.mockResolvedValue({
        success: false,
        message: 'Failed to create MV',
      });

      const req = { requestId: 'req-5' };
      const res = createMockRes();

      const result = await createSampleAndPromoReportMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Failed to create MV',
        500,
        'INTERNAL_ERROR',
        'req-5',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });

    test('handles unexpected errors and returns generic errorResponse', async () => {
      const { createSampleAndPromoReportMaterializedView } = await importController();

      createSampleAndPromoReportMVMock.mockRejectedValue(new Error('Unexpected'));

      const req = { requestId: 'req-6' };
      const res = createMockRes();

      const result = await createSampleAndPromoReportMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating Sample and Promo Report materialized view',
        500,
        'INTERNAL_ERROR',
        'req-6',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });
  });

  describe('createDailyCallDetailReportMaterializedView', () => {
    test('returns success and seeds cache when MV creation succeeds', async () => {
      const { createDailyCallDetailReportMaterializedView } = await importController();

      createDailyCallDetailReportMVMock.mockResolvedValue({
        success: true,
        message: 'Daily MV created',
        recordCount: 3,
      });

      const req = { requestId: 'req-7' };
      const res = createMockRes();

      const result = await createDailyCallDetailReportMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 200 }));

      await Promise.resolve();
      expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['daily_call_report']);
    });

    test('returns errorResponse when MV creation fails', async () => {
      const { createDailyCallDetailReportMaterializedView } = await importController();

      createDailyCallDetailReportMVMock.mockResolvedValue({
        success: false,
        message: 'Daily MV failed',
      });

      const req = { requestId: 'req-8' };
      const res = createMockRes();

      const result = await createDailyCallDetailReportMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Daily MV failed',
        500,
        'INTERNAL_ERROR',
        'req-8',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });

    test('handles unexpected errors and returns generic errorResponse', async () => {
      const { createDailyCallDetailReportMaterializedView } = await importController();

      createDailyCallDetailReportMVMock.mockRejectedValue(new Error('Unexpected'));

      const req = { requestId: 'req-9' };
      const res = createMockRes();

      const result = await createDailyCallDetailReportMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating Daily Call Detail Report materialized view',
        500,
        'INTERNAL_ERROR',
        'req-9',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });
  });

  describe('createCallAndRcpaStatusReportMaterializedView', () => {
    test('returns success and seeds cache when MV creation succeeds', async () => {
      const { createCallAndRcpaStatusReportMaterializedView } = await importController();

      createCallAndRcpaStatusReportMVMock.mockResolvedValue({
        success: true,
        message: 'Call & RCPA MV created',
        recordCount: 4,
      });

      const req = { requestId: 'req-10' };
      const res = createMockRes();

      const result = await createCallAndRcpaStatusReportMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 200 }));

      await Promise.resolve();
      expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith([
        'call_and_rcpa_report',
      ]);
    });

    test('returns errorResponse when MV creation fails', async () => {
      const { createCallAndRcpaStatusReportMaterializedView } = await importController();

      createCallAndRcpaStatusReportMVMock.mockResolvedValue({
        success: false,
        message: 'Call & RCPA MV failed',
      });

      const req = { requestId: 'req-11' };
      const res = createMockRes();

      const result = await createCallAndRcpaStatusReportMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Call & RCPA MV failed',
        500,
        'INTERNAL_ERROR',
        'req-11',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });

    test('handles unexpected errors and returns generic errorResponse', async () => {
      const { createCallAndRcpaStatusReportMaterializedView } = await importController();

      createCallAndRcpaStatusReportMVMock.mockRejectedValue(new Error('Unexpected'));

      const req = { requestId: 'req-12' };
      const res = createMockRes();

      const result = await createCallAndRcpaStatusReportMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating Call and RCPA Status Report materialized view',
        500,
        'INTERNAL_ERROR',
        'req-12',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });
  });

  describe('createHcpMastersMaterializedView', () => {
    test('returns success and seeds cache when MV creation succeeds', async () => {
      const { createHcpMastersMaterializedView } = await importController();

      createHcpMastersS3MVMock.mockResolvedValue({
        success: true,
        message: 'HCP Masters materialized view created successfully',
        recordCount: 50,
      });

      const req = { requestId: 'req-hcp-1' };
      const res = createMockRes();

      const result = await createHcpMastersMaterializedView(req, res);

      expect(successResponseMock).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 200 }));

      await Promise.resolve();
      expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['hcp_masters']);
    });

    test('returns errorResponse when MV creation fails', async () => {
      const { createHcpMastersMaterializedView } = await importController();

      createHcpMastersS3MVMock.mockResolvedValue({
        success: false,
        message: 'HCP Masters MV failed',
      });

      const req = { requestId: 'req-hcp-2' };
      const res = createMockRes();

      const result = await createHcpMastersMaterializedView(req, res);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'HCP Masters MV failed',
        500,
        'INTERNAL_ERROR',
        'req-hcp-2',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });

    test('handles unexpected errors and returns generic errorResponse', async () => {
      const { createHcpMastersMaterializedView } = await importController();

      createHcpMastersS3MVMock.mockRejectedValue(new Error('Unexpected'));

      const req = { requestId: 'req-hcp-3' };
      const res = createMockRes();

      const result = await createHcpMastersMaterializedView(req, res);

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        'Unexpected error while creating HCP Masters materialized view',
        500,
        'INTERNAL_ERROR',
        'req-hcp-3',
        req
      );
      expect(result).toEqual(expect.objectContaining({ status: 500 }));
    });
  });
});


