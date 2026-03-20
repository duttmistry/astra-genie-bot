/**
 * Unit tests for s3ImportQueue.service.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/gbq-s3-data-sync/queue-manager/s3ImportQueue.service.js';

describe('s3ImportQueue.service', () => {
  let insertDataUsingS3Mock;
  let deleteDataUsingS3Mock;
  let fetchPendingProcessToExecuteMock;
  let dbMock;
  let refreshMaterializedViewByReportKeyMock;
  let loggerMock;
  let emailServiceMock;
  let momentMock;
  let envMock;
  let consoleLogSpy;
  let consoleInfoSpy;
  let consoleErrorSpy;

  const mockMoment = (inPauseWindow = false) => {
    const formatVal = '09-03-2026 12:00:00';
    return {
      format: () => formatVal,
      tz: () => ({
        format: () => formatVal,
        isSameOrAfter: () => inPauseWindow,
        isSameOrBefore: () => inPauseWindow,
      }),
    };
  };

  const setupMocks = async (opts = {}) => {
    jest.resetModules();
    insertDataUsingS3Mock = jest.fn().mockResolvedValue(undefined);
    deleteDataUsingS3Mock = jest.fn().mockResolvedValue(undefined);
    fetchPendingProcessToExecuteMock = jest.fn();
    const updateMock = jest.fn().mockResolvedValue(undefined);
    const findOneMock = jest.fn();
    dbMock = {
      GbqAppS3SyncLogs: { findOne: findOneMock, update: updateMock },
      sequelize: {
        fn: jest.fn((name, ...args) => ({ name, args })),
        col: jest.fn((name) => ({ col: name })),
      },
    };
    refreshMaterializedViewByReportKeyMock = jest
      .fn()
      .mockResolvedValue({ success: true, recordCount: 1, message: 'ok' });
    loggerMock = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    emailServiceMock = {
      sendSyncFailureEmail: jest.fn().mockResolvedValue(undefined),
      sendSyncSuccessEmail: jest.fn().mockResolvedValue(undefined),
    };
    momentMock = jest.fn(() => mockMoment(opts.inPauseWindow ?? false));
    envMock = {
      GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_BEGINS: 'DD-MM-YYYY HH:mm:ss',
      GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_ENDS: 'DD-MM-YYYY HH:mm:ss',
    };

    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleInfoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    jest.unstable_mockModule(
      '../../../../../src/modules/gbq-s3-data-sync/services/gbqS3DataSync.service.js',
      () => ({
        insertDataUsingS3: insertDataUsingS3Mock,
        deleteDataUsingS3: deleteDataUsingS3Mock,
      })
    );
    jest.unstable_mockModule(
      '../../../../../src/modules/gbq-s3-data-sync/services/dataSyncTrigger.service.js',
      () => ({
        fetchPendingProcessToExecute: fetchPendingProcessToExecuteMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: dbMock,
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/gbq-s3-data-sync/services/mv-refresh-by-report-key.service.js',
      () => ({
        refreshMaterializedViewByReportKey: refreshMaterializedViewByReportKeyMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../../../src/services/email.service.js', () => ({
      default: emailServiceMock,
    }));
    jest.unstable_mockModule('moment-timezone', () => ({ default: momentMock }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: envMock,
    }));

    const mod = await import(SERVICE_PATH);
    return {
      default: mod.default,
      findOneMock: dbMock.GbqAppS3SyncLogs.findOne,
      updateMock: dbMock.GbqAppS3SyncLogs.update,
      fetchPendingProcessToExecuteMock,
    };
  };

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleInfoSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
  });

  describe('trigger', () => {
    test('when not in pause window, runs processLoop and stops when no pending jobs', async () => {
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValue(null);

      await queueService.trigger();

      expect(consoleLogSpy).toHaveBeenCalledWith('Queue started');
      expect(consoleLogSpy).toHaveBeenCalledWith('No pending jobs');
      expect(consoleLogSpy).toHaveBeenCalledWith('Queue stopped');
      expect(fetchMock).toHaveBeenCalled();
    });

    test('when in pause window, logs pause message and does not run processLoop', async () => {
      const { default: queueService } = await setupMocks({ inPauseWindow: true });

      await queueService.trigger();

      expect(consoleInfoSpy).toHaveBeenCalledWith(
        expect.stringContaining('Process has been paused during')
      );
      expect(fetchPendingProcessToExecuteMock).not.toHaveBeenCalled();
    });

    test('when already running, skips and logs', async () => {
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockImplementation(() => new Promise(() => {}));

      const firstPromise = queueService.trigger();
      await Promise.resolve();
      const secondPromise = queueService.trigger();
      await secondPromise;

      expect(consoleLogSpy).toHaveBeenCalledWith('Queue already running, skipping trigger');
    });

    test('on processLoop throw, logs crash and resets isRunning', async () => {
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockRejectedValue(new Error('crash'));

      await queueService.trigger();

      expect(consoleErrorSpy).toHaveBeenCalledWith('Queue crashed:', expect.any(Error));
      expect(consoleLogSpy).toHaveBeenCalledWith('Queue stopped');
    });
  });

  describe('processLoop (via trigger)', () => {
    test('skips validation, MV refresh and email when total_record_count is zero', async () => {
      const job = {
        id: 10,
        process_name: 'DAILY_CALL_REPORT',
        file_type: 'insert',
        file_name_prefix: 'prefix',
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 0 });

      await queueService.trigger();

      expect(loggerMock.info).toHaveBeenCalledWith(
        '[Queue] Job 10: total_record_count is 0, skipping validation, MV refresh and email.'
      );
      expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
        { mv_refresh_status: 'skipped' },
        { where: { id: 10 } }
      );
      expect(refreshMaterializedViewByReportKeyMock).not.toHaveBeenCalled();
      expect(emailServiceMock.sendSyncFailureEmail).not.toHaveBeenCalled();
      expect(emailServiceMock.sendSyncSuccessEmail).not.toHaveBeenCalled();
    });

    test('insert job: calls insertDataUsingS3, handleMvRefresh, handleFailureEmail', async () => {
      const job = {
        id: 1,
        process_name: 'DAILY_CALL_REPORT',
        file_type: 'insert',
        file_name_prefix: 'prefix',
        gbq_start_date: null,
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({
          toJSON: () => ({
            app_status: 'completed',
            app_processed_records_count: 1,
            total_count_after_sync: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(insertDataUsingS3Mock).toHaveBeenCalledWith(
        'DAILY_CALL_REPORT',
        1,
        false,
        'prefix'
      );
      expect(refreshMaterializedViewByReportKeyMock).toHaveBeenCalledWith('DAILY_CALL_REPORT');
      expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
        { mv_refresh_status: 'completed' },
        { where: { id: 1 } }
      );
    });

    test('full job: calls insertDataUsingS3 with isFull true', async () => {
      const job = {
        id: 2,
        process_name: 'ASTRA_REPORT',
        file_type: 'full',
        file_name_prefix: 'full-prefix',
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({ app_status: 'completed' }) })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(insertDataUsingS3Mock).toHaveBeenCalledWith('ASTRA_REPORT', 2, true, 'full-prefix');
    });

    test('delete job: calls deleteDataUsingS3, handleMvRefresh, handleFailureEmail', async () => {
      const job = {
        id: 3,
        process_name: 'CALL_RCPA',
        file_type: 'delete',
        file_name_prefix: 'del-prefix',
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({ app_status: 'completed' }) })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(deleteDataUsingS3Mock).toHaveBeenCalledWith('CALL_RCPA', 3, 'del-prefix');
      expect(refreshMaterializedViewByReportKeyMock).toHaveBeenCalledWith('CALL_RCPA');
    });

    test('when job throws, marks failed and logs', async () => {
      const job = { id: 4, process_name: 'X', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, updateMock, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      insertDataUsingS3Mock.mockRejectedValueOnce(new Error('insert failed'));

      await queueService.trigger();

      expect(updateMock).toHaveBeenCalledWith(
        { app_status: 'FAILED', app_fail_reason: 'insert failed', app_ended_at: expect.any(Date) },
        { where: { id: 4 } }
      );
      expect(loggerMock.error).toHaveBeenCalledWith('[Queue] Job failed: 4', expect.any(Object));
      expect(consoleErrorSpy).toHaveBeenCalledWith('Job failed: 4', expect.any(Error));
    });

    test('skips MV refresh for DIVISION_KPI_MSTR after successful validation', async () => {
      const job = {
        id: 11,
        process_name: 'DIVISION_KPI_MSTR',
        file_type: 'insert',
        file_name_prefix: 'p',
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(refreshMaterializedViewByReportKeyMock).not.toHaveBeenCalled();
      expect(emailServiceMock.sendSyncSuccessEmail).not.toHaveBeenCalled();
    });
  });

  describe('handleFailureEmail (via processLoop)', () => {
    test('when app_fail_file_count > 0, sends email and logs', async () => {
      const job = {
        id: 5,
        process_name: 'DAILY_CALL_REPORT',
        file_type: 'insert',
        file_name_prefix: 'pf',
        gbq_start_date: '2026-01-01',
      };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValue({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
            app_fail_reason: 'Bad file',
            app_fail_file_count: 2,
            app_status: 'completed',
            total_count_after_sync: 80,
            app_success_sync_count: 80,
          }),
        });

      await queueService.trigger();

      expect(loggerMock.warn).toHaveBeenCalledWith(
        expect.stringContaining('has failure reason. Sending failure alert email.'),
        expect.any(Object)
      );
      expect(emailServiceMock.sendSyncFailureEmail).toHaveBeenCalledWith({
        report_key: 'DAILY_CALL_REPORT',
        file_prefix: 'pf',
        upload_timestamp: '2026-01-01',
        error_reason: 'Bad file',
        record_mismatch: {
          processed: 1,
          synced: 80,
          successFiles: 1,
          failedFiles: 2,
        },
        log_id: 5,
      });
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining('Failure alert email sent for job 5')
      );
    });

    test('when findOne throws, logs error and does not send email', async () => {
      const job = { id: 6, process_name: 'X', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({ app_status: 'completed' }) })
        .mockRejectedValue(new Error('DB error'));

      await queueService.trigger();

      expect(loggerMock.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to send failure alert email'),
        expect.objectContaining({ error: 'DB error' })
      );
      expect(emailServiceMock.sendSyncFailureEmail).not.toHaveBeenCalled();
    });
  });

  describe('validateJobResult branches (via processLoop)', () => {
    test('when file count mismatches, marks job failed via setJobFailed', async () => {
      const job = { id: 12, process_name: 'X', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 5 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 5,
            file_count: 2,
            app_processed_records_count: 5,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(loggerMock.warn).toHaveBeenCalledWith(
        '[Queue] Job 12: File count not matched (expected: 2, processed: 1)'
      );
      expect(dbMock.sequelize.fn).toHaveBeenCalled();
      expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          app_status: 'failed',
          mv_refresh_status: 'skipped',
        }),
        { where: { id: 12 } }
      );
    });

    test('when processed record count mismatches, marks job failed via setJobFailed', async () => {
      const job = { id: 13, process_name: 'X', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 5 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 5,
            file_count: 1,
            app_processed_records_count: 4,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) });

      await queueService.trigger();

      expect(loggerMock.warn).toHaveBeenCalledWith(
        '[Queue] Job 13: Records mismatch after processing (expected: 5, processed: 4)'
      );
      expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          app_status: 'failed',
          mv_refresh_status: 'skipped',
        }),
        { where: { id: 13 } }
      );
    });

    test('when app_fail_reason exists, marks app status failed and sends failure email', async () => {
      const job = { id: 14, process_name: 'X', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
            app_fail_reason: 'bad',
            app_fail_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({
          toJSON: () => ({
            app_fail_reason: 'bad',
            app_fail_file_count: 1,
            app_processed_records_count: 1,
            app_success_sync_count: 1,
            app_success_file_count: 1,
          }),
        });

      await queueService.trigger();

      expect(loggerMock.warn).toHaveBeenCalledWith(
        '[Queue] Job 14: completed with failures, marking as FAILED.',
        { failReason: 'bad' }
      );
      expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
        { app_status: 'FAILED', app_ended_at: expect.any(Date) },
        { where: { id: 14 } }
      );
      expect(emailServiceMock.sendSyncFailureEmail).toHaveBeenCalled();
    });
  });

  describe('handleMvRefresh (via processLoop)', () => {
    test('when MV refresh fails, logs warn and does not update status', async () => {
      const job = { id: 7, process_name: 'DAILY_CALL_REPORT', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, updateMock, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) })
        .mockResolvedValueOnce({ toJSON: () => ({}) });
      refreshMaterializedViewByReportKeyMock.mockResolvedValueOnce({
        success: false,
        message: 'MV error',
      });

      await queueService.trigger();

      expect(loggerMock.warn).toHaveBeenCalledWith(
        expect.stringContaining('MV refresh failed after insert for job 7'),
        expect.objectContaining({ error: 'MV error' })
      );
      expect(updateMock).not.toHaveBeenCalledWith(
        { mv_refresh_status: 'completed' },
        expect.any(Object)
      );
    });
  });

  describe('handleSuccessEmail', () => {
    test('logs error when sending success email fails', async () => {
      const job = { id: 15, process_name: 'DAILY_CALL_REPORT', file_type: 'insert', file_name_prefix: 'p' };
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce(job).mockResolvedValueOnce(null);
      dbMock.GbqAppS3SyncLogs.findOne
        .mockResolvedValueOnce({ total_record_count: 1 })
        .mockResolvedValueOnce({
          toJSON: () => ({
            total_record_count: 1,
            file_count: 1,
            app_processed_records_count: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({
          toJSON: () => ({
            app_status: 'completed',
            app_processed_records_count: 1,
            total_count_after_sync: 1,
            app_success_file_count: 1,
          }),
        })
        .mockResolvedValueOnce({ toJSON: () => ({}) });
      emailServiceMock.sendSyncSuccessEmail.mockRejectedValueOnce(new Error('mail fail'));

      await queueService.trigger();

      expect(loggerMock.error).toHaveBeenCalledWith(
        '[Queue] Failed to send success alert email for job 15',
        expect.objectContaining({ error: 'mail fail' })
      );
    });
  });

  describe('fetchNextPending', () => {
    test('delegates to fetchPendingProcessToExecute', async () => {
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValueOnce({ id: 123 });

      await expect(queueService.fetchNextPending()).resolves.toEqual({ id: 123 });
    });
  });

  describe('markDone', () => {
    test('updates log with COMPLETED and app_ended_at', async () => {
      const { default: queueService, updateMock, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValue(null);

      await queueService.markDone(99);

      expect(updateMock).toHaveBeenCalledWith(
        { app_status: 'COMPLETED', app_ended_at: expect.any(Date) },
        { where: { id: 99 } }
      );
    });
  });

  describe('markFailed', () => {
    test('updates log with FAILED, reason and app_ended_at', async () => {
      const { default: queueService, updateMock, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValue(null);

      await queueService.markFailed(88, 'Test failure');

      expect(updateMock).toHaveBeenCalledWith(
        {
          app_status: 'FAILED',
          app_fail_reason: 'Test failure',
          app_ended_at: expect.any(Date),
        },
        { where: { id: 88 } }
      );
    });
  });

  describe('singleton', () => {
    test('export is an object with trigger, processLoop, markDone, markFailed', async () => {
      const { default: queueService } = await setupMocks();
      expect(typeof queueService.trigger).toBe('function');
      expect(typeof queueService.processLoop).toBe('function');
      expect(typeof queueService.markDone).toBe('function');
      expect(typeof queueService.markFailed).toBe('function');
    });

    test('second constructor call returns same instance (singleton)', async () => {
      const { default: queueService, fetchPendingProcessToExecuteMock: fetchMock } = await setupMocks();
      fetchMock.mockResolvedValue(null);
      const mod = await import(SERVICE_PATH);
      const instance1 = mod.default;
      const instance2 = new mod.S3ImportQueueService();
      expect(instance2).toBe(instance1);
    });
  });
});
