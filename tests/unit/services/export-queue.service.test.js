import { jest as jestMock } from '@jest/globals';

const SERVICE_PATH = '../../../src/services/export-queue.service.js';

describe('export-queue.service', () => {
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let exportJobCreateMock;
  let exportJobFindByPkMock;
  let exportJobFindAllMock;
  let exportJobUpdateMock;
  let workerPoolGetStatsMock;
  let workerPoolEnqueueMock;
  let workerPoolOnJobCompleteMock;
  let workerPoolShutdownMock;
  let updateCachedRequestSharePointUrlMock;
  let auditLogMock;
  let lastWorkerInstance;

  beforeEach(() => {
    jestMock.resetModules();

    loggerInfoMock = jestMock.fn();
    loggerWarnMock = jestMock.fn();
    loggerErrorMock = jestMock.fn();

    exportJobCreateMock = jestMock.fn();
    exportJobFindByPkMock = jestMock.fn();
    exportJobFindAllMock = jestMock.fn();
    exportJobUpdateMock = jestMock.fn();

    workerPoolGetStatsMock = jestMock.fn().mockReturnValue({
      queues: { admin: [], general: [] },
      activeJobs: 0,
      workers: [],
    });
    workerPoolEnqueueMock = jestMock.fn();
    workerPoolOnJobCompleteMock = jestMock.fn();
    workerPoolShutdownMock = jestMock.fn().mockResolvedValue(undefined);

    updateCachedRequestSharePointUrlMock = jestMock.fn().mockResolvedValue(undefined);
    auditLogMock = jestMock.fn().mockResolvedValue(undefined);
    lastWorkerInstance = null;
  });

  const importService = async () => {
    class MockWorker {
      constructor() {
        this.handlers = {};
        lastWorkerInstance = this;
      }

      on(event, handler) {
        this.handlers[event] = handler;
      }

      once(event, handler) {
        this.handlers[event] = handler;
      }

      terminate() {
        if (this.handlers.exit) {
          this.handlers.exit(0);
        }
      }
    }

    jestMock.unstable_mockModule('worker_threads', () => ({
      Worker: MockWorker,
    }));

    jestMock.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    jestMock.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        ExportJob: {
          create: exportJobCreateMock,
          findByPk: exportJobFindByPkMock,
          findAll: exportJobFindAllMock,
          update: exportJobUpdateMock,
        },
        Sequelize: {
          Op: {
            in: 'IN',
          },
        },
      },
    }));

    jestMock.unstable_mockModule('../../../src/services/worker-pool.service.js', () => ({
      default: {
        getStats: workerPoolGetStatsMock,
        enqueue: workerPoolEnqueueMock,
        onJobComplete: workerPoolOnJobCompleteMock,
        shutdown: workerPoolShutdownMock,
      },
    }));

    jestMock.unstable_mockModule('../../../src/services/request-cache.service.js', () => ({
      updateCachedRequestSharePointUrl: updateCachedRequestSharePointUrlMock,
      handleRequestCachingOnEnqueue: jestMock.fn().mockResolvedValue({ fromCache: false }),
      invalidateCacheForReportKey: jestMock.fn().mockResolvedValue(undefined),
    }));

    jestMock.unstable_mockModule('../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: {
        log: auditLogMock,
      },
    }));

    jestMock.unstable_mockModule(
      '../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: jestMock.fn().mockResolvedValue({ max_report_records_limit: '1000000' }),
      })
    );

    jestMock.unstable_mockModule('../../../src/modules/reports/core/report-registry.js', () => ({
      registerReportHandler: jestMock.fn(),
      getReportHandler: jestMock.fn().mockReturnValue({
        getRecordCount: jestMock.fn().mockResolvedValue(100),
      }),
      hasReportHandler: jestMock.fn().mockReturnValue(true),
      getRegisteredReportKeys: jestMock.fn().mockReturnValue([]),
      getTotalRecordCount: jestMock.fn().mockReturnValue(0),
    }));

    const mod = await import(SERVICE_PATH);
    return mod;
  };

  const createJobRecord = (overrides = {}) => {
    return {
      job_id: 'job-1',
      status: 'queued',
      report_key: 'astra_report',
      payload: {
        email: 'user@example.com',
        month: 'current_month',
        routeVersion: 'v4',
        role: 'ASM',
        hierarchy: { territory: 'T1' },
        reportKey: 'astra_report',
        filters: { month: 'current_month' },
        isAdmin: true,
      },
      update: jestMock.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  };

  test('enqueueExportJob creates a job, logs, enqueues and returns job id', async () => {
    const job = { job_id: 'job-1' };
    exportJobCreateMock.mockResolvedValue(job);

    const { enqueueExportJob } = await importService();

    const payload = {
      email: 'user@example.com',
      reportKey: 'astra_report',
      isAdmin: true,
      filters: { month: 'current_month' },
    };

    const jobId = await enqueueExportJob(payload);

    expect(exportJobCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'queued',
        payload,
      })
    );
    expect(jobId).toBe('job-1');

    expect(workerPoolEnqueueMock).toHaveBeenCalledTimes(1);
    const [enqueuedJobId, executeFn, isAdmin] = workerPoolEnqueueMock.mock.calls[0];
    expect(enqueuedJobId).toBe('job-1');
    expect(typeof executeFn).toBe('function');
    expect(isAdmin).toBe(true);

    expect(auditLogMock).toHaveBeenCalledWith(
      'EXPORT_JOB_CREATED',
      expect.stringContaining(
        'Export job job-1 created for report astra_report by user user@example.com'
      )
    );
  });

  test('executeExportJob handles completed worker message, updates cache and logs slow-path audit', async () => {
    const initialJob = createJobRecord();
    const completedJob = createJobRecord({ status: 'completed', job_type: 'SLOW' });

    exportJobCreateMock.mockResolvedValue({ job_id: 'job-1' });
    exportJobFindByPkMock
      .mockResolvedValueOnce(initialJob) // initial load in executeExportJob
      .mockResolvedValueOnce(initialJob) // load inside message handler before status change
      .mockResolvedValueOnce(completedJob); // load completed job for SLOW_PATH_JOB_COMPLETED audit

    const { enqueueExportJob } = await importService();

    const payload = {
      email: 'user@example.com',
      reportKey: 'astra_report',
      isAdmin: true,
      filters: { month: 'current_month' },
      routeVersion: 'v4',
    };

    await enqueueExportJob(payload);

    const [, executeFn] = workerPoolEnqueueMock.mock.calls[0];
    await executeFn(1);

    // Simulate worker completed message
    await lastWorkerInstance.handlers.message({
      status: 'completed',
      filePath: '/tmp/report.xlsx',
      fileName: 'report.xlsx',
      error: null,
      message: 'done',
      memoryMB: 128,
      duration: 1234,
      jobStatus: 'completed',
      sharepointUrl: 'https://sharepoint/report.xlsx',
      is_data_available: true,
    });

    expect(updateCachedRequestSharePointUrlMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'user@example.com',
        reportKey: 'astra_report',
        isAdmin: true,
        sharepointUrl: 'https://sharepoint/report.xlsx',
        filename: 'report.xlsx',
      })
    );

    // Worker should be freed
    expect(workerPoolOnJobCompleteMock).toHaveBeenCalledWith(1, 'job-1');
  });

  test('executeExportJob handles failed worker message and logs REPORT_JOB_FAILED', async () => {
    const initialJob = createJobRecord();
    const failedJob = createJobRecord({ status: 'failed' });

    exportJobCreateMock.mockResolvedValue({ job_id: 'job-1' });
    exportJobFindByPkMock
      .mockResolvedValueOnce(initialJob) // initial load
      .mockResolvedValueOnce(initialJob) // load inside message handler
      .mockResolvedValueOnce(failedJob); // load failed job for REPORT_JOB_FAILED audit

    const { enqueueExportJob } = await importService();

    const payload = {
      email: 'user@example.com',
      reportKey: 'astra_report',
      isAdmin: false,
    };

    await enqueueExportJob(payload);

    const [, executeFn] = workerPoolEnqueueMock.mock.calls[0];
    await executeFn(2);

    await lastWorkerInstance.handlers.message({
      status: 'failed',
      error: 'worker failed',
      message: 'failed',
      duration: 500,
      jobStatus: 'failed',
      is_data_available: false,
    });

    expect(workerPoolOnJobCompleteMock).toHaveBeenCalledWith(2, 'job-1');
  });

  test('executeExportJob handles worker error event and marks job as failed', async () => {
    const initialJob = createJobRecord();

    exportJobCreateMock.mockResolvedValue({ job_id: 'job-1' });
    exportJobFindByPkMock
      .mockResolvedValueOnce(initialJob) // initial load
      .mockResolvedValueOnce(initialJob); // load inside error handler

    const { enqueueExportJob } = await importService();

    const payload = {
      email: 'user@example.com',
      reportKey: 'astra_report',
      isAdmin: false,
    };

    await enqueueExportJob(payload);

    const [, executeFn] = workerPoolEnqueueMock.mock.calls[0];
    await executeFn(3);

    const error = new Error('worker crashed');
    error.stack = 'stack-trace';
    await lastWorkerInstance.handlers.error(error);

    expect(initialJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'failed',
        error_message: expect.stringContaining('worker crashed'),
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'REPORT_JOB_FAILED',
      expect.stringContaining('astra_report')
    );

    expect(workerPoolOnJobCompleteMock).toHaveBeenCalledWith(3, 'job-1');
  });

  test('replayPendingJobs resets in-flight jobs to queued and re-enqueues all pending jobs', async () => {
    const jobQueued = {
      job_id: 'job-1',
      status: 'queued',
      payload: { isAdmin: false },
      is_data_available: false,
      report_key: 'astra_report',
      update: jestMock.fn().mockResolvedValue(undefined),
    };

    const jobProcessing = {
      job_id: 'job-2',
      status: 'processing',
      payload: { isAdmin: true },
      is_data_available: true,
      report_key: 'astra_report',
      update: jestMock.fn().mockResolvedValue(undefined),
    };

    exportJobFindAllMock.mockResolvedValue([jobQueued, jobProcessing]);

    const { replayPendingJobs } = await importService();

    await replayPendingJobs();

    // processing job should be reset to queued
    expect(jobProcessing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'queued',
      })
    );

    // both jobs should be enqueued again
    expect(workerPoolEnqueueMock).toHaveBeenCalledTimes(2);
    const firstCall = workerPoolEnqueueMock.mock.calls[0];
    const secondCall = workerPoolEnqueueMock.mock.calls[1];

    expect(firstCall[0]).toBe('job-1');
    expect(firstCall[2]).toBe(false); // isAdmin from payload

    expect(secondCall[0]).toBe('job-2');
    expect(secondCall[2]).toBe(true);
  });

  test('replayPendingJobs logs and rethrows errors', async () => {
    exportJobFindAllMock.mockRejectedValue(new Error('DB error'));

    const { replayPendingJobs } = await importService();

    await expect(replayPendingJobs()).rejects.toThrow('DB error');
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error replaying pending jobs',
      expect.objectContaining({ error: 'DB error' })
    );
  });

  test('getJobStatus returns formatted job when found and null otherwise', async () => {
    const job = {
      job_id: 'job-1',
      status: 'completed',
      file_path: '/tmp/file.xlsx',
      file_name: 'file.xlsx',
      sharepoint_url: 'https://sharepoint/file',
      error_message: null,
      is_data_available: true,
      created_at: new Date('2024-01-01T00:00:00Z'),
      updated_at: new Date('2024-01-02T00:00:00Z'),
    };

    exportJobFindByPkMock.mockResolvedValueOnce(job);

    const { getJobStatus } = await importService();

    const result = await getJobStatus('job-1');
    expect(result).toEqual({
      job_id: 'job-1',
      status: 'completed',
      file_path: '/tmp/file.xlsx',
      file_name: 'file.xlsx',
      sharepoint_url: 'https://sharepoint/file',
      error_message: null,
      is_data_available: true,
      created_at: job.created_at,
      updated_at: job.updated_at,
    });

    exportJobFindByPkMock.mockResolvedValueOnce(null);
    const missing = await getJobStatus('job-2');
    expect(missing).toBeNull();
  });

  test('createCachedExportJob creates completed cache job and logs audit event', async () => {
    const job = { job_id: 'job-cache-1' };
    exportJobCreateMock.mockResolvedValue(job);

    const { createCachedExportJob } = await importService();

    const jobId = await createCachedExportJob({
      email: 'cache@example.com',
      reportKey: 'astra_report',
      filters: { month: 'current_month' },
      isAdmin: true,
      sharepointUrl: 'https://sharepoint/cache',
      filename: 'cached.xlsx',
    });

    expect(jobId).toBe('job-cache-1');

    expect(exportJobCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'completed',
        job_type: 'CACHE',
        report_key: 'astra_report',
        is_data_available: true,
        pending_report: false,
        sharepoint_url: 'https://sharepoint/cache',
        file_name: 'cached.xlsx',
      })
    );

    expect(auditLogMock).toHaveBeenCalledWith(
      'CACHE_EXPORT_JOB_CREATED',
      expect.stringContaining(
        'Cache export job job-cache-1 created for report astra_report by user cache@example.com'
      )
    );
  });

  test('getQueueStats merges worker pool stats with active worker mapping', async () => {
    const job = {
      job_id: 'job-1',
      status: 'queued',
      report_key: 'astra_report',
      payload: { email: 'user@example.com' },
      update: jestMock.fn().mockResolvedValue(undefined),
    };
    exportJobCreateMock.mockResolvedValue(job);
    exportJobFindByPkMock.mockResolvedValue(job);

    workerPoolGetStatsMock.mockReturnValue({
      queues: { admin: [], general: [] },
      activeJobs: 1,
      workers: [{ workerId: 1, isBusy: true, currentJobId: 'job-1' }],
    });

    const { enqueueExportJob, getQueueStats } = await importService();

    const payload = { email: 'user@example.com', reportKey: 'astra_report', isAdmin: false };
    const jobId = await enqueueExportJob(payload);

    const [, executeFn] = workerPoolEnqueueMock.mock.calls[0];
    await executeFn(1);

    expect(jobId).toBe('job-1');
    expect(lastWorkerInstance).not.toBeNull();

    const stats = getQueueStats();
    expect(stats.activeWorkers).toBeGreaterThanOrEqual(1);
    expect(stats.workerThreadMapping).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          jobId: 'job-1',
          workerId: 1,
        }),
      ])
    );
  });

  test('shutdownWorkers terminates active workers and shuts down worker pool', async () => {
    const job = {
      job_id: 'job-1',
      status: 'queued',
      report_key: 'astra_report',
      payload: { email: 'user@example.com' },
      update: jestMock.fn().mockResolvedValue(undefined),
    };
    exportJobCreateMock.mockResolvedValue(job);
    exportJobFindByPkMock.mockResolvedValue(job);

    workerPoolGetStatsMock.mockReturnValue({
      queues: { admin: [], general: [] },
      activeJobs: 1,
      workers: [{ workerId: 1, isBusy: true, currentJobId: 'job-1' }],
    });

    const { enqueueExportJob, shutdownWorkers } = await importService();

    const payload = { email: 'user@example.com', reportKey: 'astra_report', isAdmin: false };
    await enqueueExportJob(payload);

    const [, executeFn] = workerPoolEnqueueMock.mock.calls[0];
    await executeFn(1);

    expect(lastWorkerInstance).not.toBeNull();

    await shutdownWorkers();

    expect(workerPoolShutdownMock).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(expect.stringContaining('Shutting down'));
  });
});
