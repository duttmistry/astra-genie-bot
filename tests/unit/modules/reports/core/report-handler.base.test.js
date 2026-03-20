import { jest } from '@jest/globals';

const BASE_PATH = '../../../../../src/modules/reports/core/report-handler.base.js';

describe('report-handler.base', () => {
  let getAdminPositionFromEmailMock;
  let getPositionFromEmailMock;
  let enqueueExportJobMock;
  let getJobStatusMock;
  let setJobTypeAndReportKeyMock;
  let createCachedExportJobMock;
  let handleRequestCachingOnEnqueueMock;

  const importBase = async () => {
    jest.resetModules();

    getAdminPositionFromEmailMock = jest.fn().mockResolvedValue(null);
    getPositionFromEmailMock = jest.fn().mockResolvedValue({
      role: 'PSR',
      tmPositionCodes: ['10'],
    });
    enqueueExportJobMock = jest.fn().mockResolvedValue('job-123');
    getJobStatusMock = jest.fn();
    setJobTypeAndReportKeyMock = jest.fn().mockResolvedValue(undefined);
    createCachedExportJobMock = jest.fn().mockResolvedValue('cached-job-1');
    handleRequestCachingOnEnqueueMock = jest.fn().mockResolvedValue(null);

    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/modules/reports/services/astra-report.service.js', () => ({
      getAdminPositionFromEmail: getAdminPositionFromEmailMock,
      getPositionFromEmail: getPositionFromEmailMock,
    }));
    jest.unstable_mockModule('../../../../../src/services/export-queue.service.js', () => ({
      enqueueExportJob: enqueueExportJobMock,
      getJobStatus: getJobStatusMock,
      setJobTypeAndReportKey: setJobTypeAndReportKeyMock,
      createCachedExportJob: createCachedExportJobMock,
    }));
    jest.unstable_mockModule('../../../../../src/services/request-cache.service.js', () => ({
      handleRequestCachingOnEnqueue: handleRequestCachingOnEnqueueMock,
    }));
    jest.unstable_mockModule('../../../../../src/config/export.config.js', () => ({
      EXPORT_JOB_TIMEOUT_MS: 90000,
      EXPORT_JOB_POLL_INTERVAL_MS: 500,
      DEFAULT_ROUTE_VERSION: 'v4',
      JOB_TYPES: { FAST: 'FAST', SLOW: 'SLOW' },
    }));

    return import(BASE_PATH);
  };

  describe('resolveUserRoleAndHierarchy', () => {
    it('returns admin role and hierarchy when getAdminPositionFromEmail returns admin', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();
      getAdminPositionFromEmailMock.mockResolvedValueOnce({ role: 'ADMIN' });

      const result = await resolveUserRoleAndHierarchy('admin@test.com');

      expect(result).toEqual({
        role: 'ADMIN',
        hierarchy: {},
        isAdmin: true,
      });
    });

    it('returns user role and hierarchy when not admin', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();
      getPositionFromEmailMock.mockResolvedValueOnce({
        role: 'ASM',
        asmPositionCodes: ['A1'],
      });

      const result = await resolveUserRoleAndHierarchy('user@test.com');

      expect(result.role).toBe('ASM');
      expect(result.hierarchy).toEqual({ asmPositionCodes: ['A1'] });
      expect(result.isAdmin).toBe(false);
    });

    it('passes monthFilter to getPositionFromEmail when provided', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();

      await resolveUserRoleAndHierarchy('user@test.com', 'current_month');

      expect(getPositionFromEmailMock).toHaveBeenCalledWith('user@test.com', 'current_month');
    });

    it('rethrows user-friendly hierarchy errors', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();
      getAdminPositionFromEmailMock.mockResolvedValueOnce(null);
      getPositionFromEmailMock.mockRejectedValueOnce(
        new Error("User with email 'x@y.com' is not found in the system hierarchy.")
      );

      await expect(resolveUserRoleAndHierarchy('x@y.com')).rejects.toThrow(
        'not found in the system hierarchy'
      );
    });

    it('maps database connection error to user-friendly message', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();
      getAdminPositionFromEmailMock.mockRejectedValueOnce(
        new Error('Database connection error while checking admin status.')
      );

      await expect(resolveUserRoleAndHierarchy('x@y.com')).rejects.toThrow(
        'Unable to verify user permissions due to database connection issue'
      );
    });

    it('maps unexpected errors to generic message', async () => {
      const { resolveUserRoleAndHierarchy } = await importBase();
      getAdminPositionFromEmailMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      await expect(resolveUserRoleAndHierarchy('x@y.com')).rejects.toThrow(
        'An unexpected error occurred while processing your request'
      );
    });
  });

  describe('pollJobStatus', () => {
    it('returns completed when job status is completed', async () => {
      const { pollJobStatus } = await importBase();
      getJobStatusMock.mockResolvedValue({
        status: 'completed',
        file_path: '/x',
        sharepoint_url: 'https://share',
      });

      const result = await pollJobStatus('job-1', 'u@t.com', Date.now(), 'astra_report');

      expect(result.status).toBe('completed');
      expect(result.jobStatus.status).toBe('completed');
    });

    it('throws when job is not found', async () => {
      const { pollJobStatus } = await importBase();
      getJobStatusMock.mockResolvedValue(null);

      await expect(
        pollJobStatus('job-1', 'u@t.com', Date.now(), 'astra_report')
      ).rejects.toThrow('Export job not found');
    });

    it('throws with max records message when job failed with max records error', async () => {
      const { pollJobStatus } = await importBase();
      getJobStatusMock.mockResolvedValue({
        status: 'failed',
        error_message: 'Report has more than 50000 records. Please apply filters.',
      });

      await expect(
        pollJobStatus('job-1', 'u@t.com', Date.now(), 'astra_report')
      ).rejects.toThrow('more than');
    });

    it('throws generic failure message when job failed without max records', async () => {
      const { pollJobStatus } = await importBase();
      getJobStatusMock.mockResolvedValue({
        status: 'failed',
        error_message: 'Excel generation failed',
      });

      await expect(
        pollJobStatus('job-1', 'u@t.com', Date.now(), 'astra_report')
      ).rejects.toThrow('Export job failed');
    });
  });

  describe('executeReportWithQueue', () => {
    it('throws when email is missing', async () => {
      const { executeReportWithQueue } = await importBase();

      await expect(
        executeReportWithQueue({ filters: {}, reportKey: 'astra_report' })
      ).rejects.toThrow('Email is required');
    });

    it('throws when reportKey is missing', async () => {
      const { executeReportWithQueue } = await importBase();

      await expect(
        executeReportWithQueue({ email: 'u@t.com', filters: {} })
      ).rejects.toThrow('Report key is required');
    });

    it('returns cache result when handleRequestCachingOnEnqueue returns fromCache', async () => {
      const { executeReportWithQueue } = await importBase();
      handleRequestCachingOnEnqueueMock.mockResolvedValueOnce({
        fromCache: true,
        sharepoint_url: 'https://cached.url',
        filename: 'cached.xlsx',
      });

      const result = await executeReportWithQueue({
        email: 'u@t.com',
        filters: {},
        reportKey: 'astra_report',
      });

      expect(result.executionType).toBe('CACHE');
      expect(result.sharepointUrl).toBe('https://cached.url');
      expect(result.fileName).toBe('cached.xlsx');
      expect(enqueueExportJobMock).not.toHaveBeenCalled();
    });

    it('enqueues job and returns completed when poll returns completed', async () => {
      const { executeReportWithQueue } = await importBase();
      getJobStatusMock.mockResolvedValue({
        status: 'completed',
        file_path: '/path',
        file_name: 'report.xlsx',
        sharepoint_url: 'https://share',
        is_data_available: true,
      });

      const result = await executeReportWithQueue({
        email: 'u@t.com',
        filters: { month: 'current_month' },
        reportKey: 'daily_call_report',
      });

      expect(enqueueExportJobMock).toHaveBeenCalled();
      expect(result.status).toBe('completed');
      expect(result.file_path).toBe('/path');
      expect(result.sharepointUrl).toBe('https://share');
    });

    it('uses provided role and hierarchy when passed', async () => {
      const { executeReportWithQueue } = await importBase();
      getJobStatusMock.mockResolvedValue({
        status: 'completed',
        file_name: 'x.xlsx',
        sharepoint_url: null,
        file_path: '/x',
        is_data_available: true,
      });

      await executeReportWithQueue({
        email: 'u@t.com',
        filters: {},
        reportKey: 'astra_report',
        role: 'ADMIN',
        hierarchy: { tmPositionCodes: [] },
        isAdmin: true,
      });

      expect(getAdminPositionFromEmailMock).not.toHaveBeenCalled();
      expect(getPositionFromEmailMock).not.toHaveBeenCalled();
    });

    it('returns job_id and SLOW message when poll times out', async () => {
      jest.resetModules();
      getAdminPositionFromEmailMock = jest.fn().mockResolvedValue(null);
      getPositionFromEmailMock = jest.fn().mockResolvedValue({ role: 'PSR', tmPositionCodes: ['10'] });
      enqueueExportJobMock = jest.fn().mockResolvedValue('job-slow');
      getJobStatusMock = jest.fn().mockResolvedValue({ status: 'processing' });
      setJobTypeAndReportKeyMock = jest.fn().mockResolvedValue(undefined);
      createCachedExportJobMock = jest.fn().mockResolvedValue('cached-1');
      handleRequestCachingOnEnqueueMock = jest.fn().mockResolvedValue(null);

      const start = 0;
      let nowCalls = 0;
      const dateNowMock = () => (nowCalls++ < 2 ? start : start + 100000);

      jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
        default: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
      }));
      jest.unstable_mockModule('../../../../../src/modules/reports/services/astra-report.service.js', () => ({
        getAdminPositionFromEmail: getAdminPositionFromEmailMock,
        getPositionFromEmail: getPositionFromEmailMock,
      }));
      jest.unstable_mockModule('../../../../../src/services/export-queue.service.js', () => ({
        enqueueExportJob: enqueueExportJobMock,
        getJobStatus: getJobStatusMock,
        setJobTypeAndReportKey: setJobTypeAndReportKeyMock,
        createCachedExportJob: createCachedExportJobMock,
      }));
      jest.unstable_mockModule('../../../../../src/services/request-cache.service.js', () => ({
        handleRequestCachingOnEnqueue: handleRequestCachingOnEnqueueMock,
      }));
      jest.unstable_mockModule('../../../../../src/config/export.config.js', () => ({
        EXPORT_JOB_TIMEOUT_MS: 50,
        EXPORT_JOB_POLL_INTERVAL_MS: 5,
        DEFAULT_ROUTE_VERSION: 'v4',
        JOB_TYPES: { FAST: 'FAST', SLOW: 'SLOW' },
      }));

      const mod = await import(BASE_PATH);
      const result = await mod.executeReportWithQueue({
        email: 'u@t.com',
        filters: {},
        reportKey: 'astra_report',
      });

      expect(result.job_id).toBe('job-slow');
      expect(result.message).toContain('job_id');
    });
  });
});
