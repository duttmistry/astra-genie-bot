import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/gbq-s3-data-sync/services/gbqS3DataSync.service.js';

describe('gbqS3DataSync.service', () => {
  let sendMock;
  let loggerMock;
  let dbMock;
  let ClientMock;
  let pipelineMock;
  let copyFromFromMock;
  let pgClientMock;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const importModule = async ({ omitLogModel = false } = {}) => {
    jest.resetModules();

    sendMock = jest.fn();
    loggerMock = { info: jest.fn(), error: jest.fn() };
    pgClientMock = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn(),
      end: jest.fn().mockResolvedValue(undefined),
    };
    ClientMock = jest.fn(() => pgClientMock);
    dbMock = {
      sequelize: {
        fn: jest.fn((name, ...args) => ({ name, args })),
        col: jest.fn((value) => value),
        literal: jest.fn((value) => value),
      },
      GbqAppS3SyncLogs: omitLogModel
        ? undefined
        : {
            findOne: jest.fn(),
            update: jest.fn().mockResolvedValue([1]),
          },
    };
    pipelineMock = jest.fn().mockResolvedValue(undefined);
    copyFromFromMock = jest.fn((sql) => sql);

    jest.unstable_mockModule('pg', () => ({
      Client: ClientMock,
    }));
    jest.unstable_mockModule('pg-copy-streams', () => ({
      default: { from: copyFromFromMock },
    }));
    jest.unstable_mockModule('@aws-sdk/client-s3', () => ({
      S3Client: jest.fn(() => ({ send: sendMock })),
      GetObjectCommand: jest.fn((input) => input),
      ListObjectsV2Command: jest.fn((input) => input),
      DeleteObjectCommand: jest.fn((input) => input),
    }));
    jest.unstable_mockModule('stream/promises', () => ({
      pipeline: pipelineMock,
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: {
        AWS_REGION: 'ap-south-1',
        DB_HOST: 'host',
        DB_USER: 'user',
        DB_PORT: '5432',
        DB_SCHEMA: 'gg_india_sfe',
        DB_PASSWORD: 'pass',
        DB_NAME: 'db',
        AWS_S3_BUCKET: 'bucket',
      },
    }));
    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: dbMock,
    }));
    jest.unstable_mockModule('moment-timezone', () => ({
      default: { tz: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../../../src/services/email.service.js', () => ({
      default: {},
    }));

    const mod = await import(MODULE_PATH);
    return {
      ...mod,
      sendMock,
      loggerMock,
      dbMock,
      ClientMock,
      pipelineMock,
      copyFromFromMock,
      pgClientMock,
    };
  };

  test('getColumnList reads CSV header and lowercases unless preserved', async () => {
    const mod = await importModule();
    sendMock.mockResolvedValueOnce({
      Body: {
        transformToString: jest.fn().mockResolvedValue('ColA,ColB\n1,2'),
      },
    });

    await expect(mod.getColumnList('file.csv')).resolves.toBe('"cola","colb"');

    sendMock.mockResolvedValueOnce({
      Body: {
        transformToString: jest.fn().mockResolvedValue('ColA,ColB\n1,2'),
      },
    });
    await expect(mod.getColumnList('file.csv', true)).resolves.toBe('"ColA","ColB"');
  });

  test('finalizeImportJobLog handles missing ids/models and appends error message when present', async () => {
    const mod = await importModule();

    await mod.finalizeImportJobLog(null, { status: 'completed' });
    expect(dbMock.GbqAppS3SyncLogs.update).not.toHaveBeenCalled();

    await mod.finalizeImportJobLog(1, { status: 'failed', errorMessage: 'boom' });
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_status: 'failed',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 1 } }
    );
  });

  test('updateJobLogProgress updates only when there are accumulated changes', async () => {
    const mod = await importModule();

    await mod.updateJobLogProgress(null, { success_record_count: 1 });
    expect(dbMock.GbqAppS3SyncLogs.update).not.toHaveBeenCalled();

    await mod.updateJobLogProgress(1, {});
    expect(dbMock.GbqAppS3SyncLogs.update).not.toHaveBeenCalled();

    await mod.updateJobLogProgress(1, {
      success_record_count: 2,
      success_file_count: 1,
      process_records_count: 3,
      failed_file_count: 1,
      error_message: 'bad file',
    });

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_fail_reason: expect.any(Object),
        app_success_sync_count: 'app_success_sync_count + 2',
        app_success_file_count: 'app_success_file_count + 1',
        app_fail_file_count: 'app_fail_file_count + 1',
        app_processed_records_count: 'app_processed_records_count + 3',
      }),
      { where: { id: 1 } }
    );
  });

  test('updateSyncLogAppStatus and updateBeforeAfterSyncCount delegate to sync log model', async () => {
    const mod = await importModule();

    await mod.updateSyncLogAppStatus(1, 'started');
    await mod.updateBeforeAfterSyncCount(1, 'total_count_before_sync', 9);

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ app_status: 'started' }),
      { where: { id: 1 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenNthCalledWith(
      2,
      { total_count_before_sync: 9 },
      { where: { id: 1 } }
    );
  });

  test('processInsertFromS3 and processDeleteFromS3 short-circuit on invalid mapping or zero records', async () => {
    const mod = await importModule();

    await mod.processInsertFromS3('UNKNOWN', 1, false, 'prefix');
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalled();

    dbMock.GbqAppS3SyncLogs.update.mockClear();
    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 0 });
    await mod.processDeleteFromS3('ASTRA_REPORT', 2, 'prefix');
    expect(loggerMock.info).toHaveBeenCalledWith(
      '[S3Delete] Job 2: total_record_count is 0, skipping process and marking as completed.'
    );
  });

  test('processDeleteFromS3 finalizes as failed when report key mapping or prefix is missing', async () => {
    const mod = await importModule();

    await mod.processDeleteFromS3('UNKNOWN', 3, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_status: 'failed',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 3 } }
    );
  });

  test('insertDataUsingS3 and deleteDataUsingS3 no-op when required params are missing', async () => {
    const mod = await importModule();
    await expect(mod.insertDataUsingS3()).resolves.toBeUndefined();
    await expect(mod.deleteDataUsingS3()).resolves.toBeUndefined();
    expect(dbMock.GbqAppS3SyncLogs.update).not.toHaveBeenCalled();
  });

  test.each([
    'ASTRA_REPORT',
    'DAILY_CALL_REPORT',
    'CALL_RCPA',
    'SAMPLE_AND_PROMO',
    'CAMPAIGN_REPORT',
    'PC_HIERARCHY',
    'DIVISION_KPI_MSTR',
    'CHEMIST_LIST',
    'RCPA',
    'TM_DOCTOR_LIST',
  ])('processInsertFromS3 maps report key %s and exits early when record count is zero', async (reportKey) => {
    const mod = await importModule();
    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 0 });

    await mod.processInsertFromS3(reportKey, 10, false, 'prefix');

    expect(loggerMock.info).toHaveBeenCalledWith(
      '[S3Insert] Job 10: total_record_count is 0, skipping process and marking as completed.'
    );
  });

  test.each([
    'ASTRA_REPORT',
    'DAILY_CALL_REPORT',
    'CALL_RCPA',
    'SAMPLE_AND_PROMO',
    'CAMPAIGN_REPORT',
    'PC_HIERARCHY',
    'DIVISION_KPI_MSTR',
    'CHEMIST_LIST',
    'RCPA',
    'TM_DOCTOR_LIST',
  ])('processDeleteFromS3 maps report key %s and exits early when record count is zero', async (reportKey) => {
    const mod = await importModule();
    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 0 });

    await mod.processDeleteFromS3(reportKey, 11, 'prefix');

    expect(loggerMock.info).toHaveBeenCalledWith(
      '[S3Delete] Job 11: total_record_count is 0, skipping process and marking as completed.'
    );
  });

  test('finalizeImportJobLog and updateJobLogProgress return when sync log model is unavailable', async () => {
    const mod = await importModule({ omitLogModel: true });

    await expect(mod.finalizeImportJobLog(1, { status: 'completed' })).resolves.toBeUndefined();
    await expect(mod.updateJobLogProgress(1, { success_record_count: 1 })).resolves.toBeUndefined();
  });

  test('processInsertFromS3 completes with no files after updating before-sync count', async () => {
    const mod = await importModule();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 2 });
    pgClientMock.query.mockResolvedValueOnce({ rows: [{ count: 7 }] });
    sendMock.mockResolvedValueOnce({ Contents: [] });

    await mod.processInsertFromS3('ASTRA_REPORT', 12, false, 'prefix');

    expect(pgClientMock.connect).toHaveBeenCalled();
    expect(consoleLogSpy).toHaveBeenCalledWith('No files found.');
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ total_count_before_sync: 7 }),
      { where: { id: 12 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'completed' }),
      { where: { id: 12 } }
    );
  });

  test('processInsertFromS3 treats null log entries and missing Contents as a completed no-file run', async () => {
    const mod = await importModule();
    jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce(null);
    pgClientMock.query.mockResolvedValueOnce({ rows: [{ count: 1 }] });
    sendMock.mockResolvedValueOnce({});

    await mod.processInsertFromS3('ASTRA_REPORT', 24, undefined, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'completed' }),
      { where: { id: 24 } }
    );
  });

  test('processDeleteFromS3 completes with no files after updating before-sync count', async () => {
    const mod = await importModule();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 2 });
    pgClientMock.query.mockResolvedValueOnce({ rows: [{ count: 4 }] });
    sendMock.mockResolvedValueOnce({ Contents: [] });

    await mod.processDeleteFromS3('ASTRA_REPORT', 13, 'prefix');

    expect(consoleLogSpy).toHaveBeenCalledWith('No files found.');
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ total_count_before_sync: 4 }),
      { where: { id: 13 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'completed' }),
      { where: { id: 13 } }
    );
  });

  test('processDeleteFromS3 treats null log entries and missing Contents as a completed no-file run', async () => {
    const mod = await importModule();
    jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce(null);
    pgClientMock.query.mockResolvedValueOnce({ rows: [{ count: 2 }] });
    sendMock.mockResolvedValueOnce({});

    await mod.processDeleteFromS3('ASTRA_REPORT', 25, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'completed' }),
      { where: { id: 25 } }
    );
  });

  test('processInsertFromS3 and processDeleteFromS3 treat undefined total_record_count as zero', async () => {
    const mod = await importModule();

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({});
    await mod.processInsertFromS3('ASTRA_REPORT', 27, false, 'prefix');

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({});
    await mod.processDeleteFromS3('ASTRA_REPORT', 28, 'prefix');

    expect(loggerMock.info).toHaveBeenCalledWith(
      '[S3Insert] Job 27: total_record_count is 0, skipping process and marking as completed.'
    );
    expect(loggerMock.info).toHaveBeenCalledWith(
      '[S3Delete] Job 28: total_record_count is 0, skipping process and marking as completed.'
    );
  });

  test('processInsertFromS3 handles full load, successful files, failed files, and after-count errors', async () => {
    const mod = await importModule();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockImplementation(async (sql) => {
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(row_fp) AS count') && sql.includes('"PC_HIERARCHY"')) {
        if (!pgClientMock._beforeCountSeen) {
          pgClientMock._beforeCountSeen = true;
          return { rows: [{ count: 11 }] };
        }
        throw new Error('after count failed');
      }
      if (typeof sql === 'string' && sql.includes('TRUNCATE TABLE gg_india_sfe."PC_HIERARCHY"')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('DROP TABLE IF EXISTS gg_india_sfe.temp_PC_HIERARCHY_insert')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('CREATE UNLOGGED TABLE gg_india_sfe.temp_PC_HIERARCHY_insert')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('TRUNCATE table gg_india_sfe.temp_PC_HIERARCHY_insert')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(*) AS count FROM gg_india_sfe.temp_PC_HIERARCHY_insert')) {
        return { rows: [{ count: 3 }] };
      }
      if (typeof sql === 'string' && sql.includes('INSERT INTO gg_india_sfe."PC_HIERARCHY"')) {
        return { rowCount: 2 };
      }
      return { rows: [] };
    });

    const bodyStream = { pipe: jest.fn() };
    sendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file-1.csv' }, { Key: 'file-2.csv' }] })
      .mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValue('Row_FP,Archive_Flag\n1,true'),
        },
      })
      .mockResolvedValueOnce({ Body: bodyStream })
      .mockRejectedValueOnce(
        Object.assign(new Error('get object failed'), {
          where: 'COPY temp',
          detail: 'bad csv row',
        })
      );

    await mod.processInsertFromS3('PC_HIERARCHY', 14, true, 'prefix');

    expect(copyFromFromMock).toHaveBeenCalledWith(
      expect.stringContaining('("Row_FP","Archive_Flag")')
    );
    expect(pipelineMock).toHaveBeenCalledWith(bodyStream, expect.anything());
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_success_sync_count: 'app_success_sync_count + 2',
        app_success_file_count: 'app_success_file_count + 1',
        app_processed_records_count: 'app_processed_records_count + 3',
      }),
      { where: { id: 14 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_fail_file_count: 'app_fail_file_count + 1',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 14 } }
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith('Error In Updating Table Count', 'after count failed');
    expect(consoleLogSpy).toHaveBeenCalledWith('🎉 All imports completed');
    expect(pgClientMock.end).toHaveBeenCalled();
  });

  test('processInsertFromS3 updates after-sync count when post-processing count succeeds', async () => {
    const mod = await importModule();
    jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 2 });
    pgClientMock.query.mockImplementation(async (sql) => {
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(row_fp) AS count') && sql.includes('"astra_report_s3"')) {
        if (!pgClientMock._insertSuccessBeforeCount) {
          pgClientMock._insertSuccessBeforeCount = true;
          return { rows: [{ count: 6 }] };
        }
        return { rows: [{ count: 8 }] };
      }
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(*) AS count FROM gg_india_sfe.temp_astra_report_s3_insert')) {
        return { rows: [{ count: 2 }] };
      }
      if (typeof sql === 'string' && sql.includes('INSERT INTO gg_india_sfe."astra_report_s3"')) {
        return { rowCount: 2 };
      }
      return {};
    });
    sendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file-1.csv' }] })
      .mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValue('row_fp,name\n1,a'),
        },
      })
      .mockResolvedValueOnce({ Body: { pipe: jest.fn() } });

    await mod.processInsertFromS3('ASTRA_REPORT', 23, false, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      { total_count_after_sync: 8 },
      { where: { id: 23 } }
    );
  });

  test('processInsertFromS3 tolerates before-sync count errors and rethrows inner processing failures after closing client', async () => {
    const mod = await importModule();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockRejectedValueOnce(new Error('before count failed'));
    sendMock.mockRejectedValueOnce(new Error('list failed'));

    await expect(mod.processInsertFromS3('ASTRA_REPORT', 15, false, 'prefix')).rejects.toThrow(
      'list failed'
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith('Error In Updating Table Count', 'before count failed');
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error in processInsertFromS3:',
      expect.objectContaining({ message: 'list failed' })
    );
    expect(pgClientMock.end).toHaveBeenCalled();
  });

  test('processInsertFromS3 records file errors without where/detail context when those fields are absent', async () => {
    const mod = await importModule();
    jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockImplementation(async (sql) => {
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(row_fp) AS count')) {
        if (!pgClientMock._simpleInsertBeforeCount) {
          pgClientMock._simpleInsertBeforeCount = true;
          return { rows: [{ count: 1 }] };
        }
        return { rows: [{ count: 1 }] };
      }
      if (typeof sql === 'string' && sql.includes('DROP TABLE IF EXISTS')) return {};
      if (typeof sql === 'string' && sql.includes('CREATE UNLOGGED TABLE')) return {};
      return {};
    });
    sendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file-1.csv' }] })
      .mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValue('row_fp,name\n1,a'),
        },
      })
      .mockRejectedValueOnce(new Error('plain failure'));

    await mod.processInsertFromS3('ASTRA_REPORT', 26, false, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_fail_reason: expect.any(Object),
        app_fail_file_count: 'app_fail_file_count + 1',
      }),
      { where: { id: 26 } }
    );
  });

  test('processInsertFromS3 rethrows connection errors', async () => {
    const mod = await importModule();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 1 });
    pgClientMock.connect.mockRejectedValueOnce(new Error('connect failed'));

    await expect(mod.processInsertFromS3('ASTRA_REPORT', 16, false, 'prefix')).rejects.toThrow(
      'connect failed'
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error in processInsertFromS3:',
      expect.objectContaining({ message: 'connect failed' })
    );
  });

  test('processDeleteFromS3 handles successful files, failed files, and after-count errors', async () => {
    const mod = await importModule();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockImplementation(async (sql) => {
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(row_fp) AS count') && sql.includes('"daily_call_detail_report_s3"')) {
        if (!pgClientMock._deleteBeforeCountSeen) {
          pgClientMock._deleteBeforeCountSeen = true;
          return { rows: [{ count: 9 }] };
        }
        throw new Error('delete after count failed');
      }
      if (typeof sql === 'string' && sql.includes('DROP TABLE IF EXISTS gg_india_sfe.temp_daily_call_detail_report_s3_delete')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('CREATE UNLOGGED TABLE gg_india_sfe.temp_daily_call_detail_report_s3_delete')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('TRUNCATE table gg_india_sfe.temp_daily_call_detail_report_s3_delete')) {
        return {};
      }
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(*) AS count FROM gg_india_sfe.temp_daily_call_detail_report_s3_delete')) {
        return { rows: [{ count: 4 }] };
      }
      if (typeof sql === 'string' && sql.includes('DELETE FROM gg_india_sfe."daily_call_detail_report_s3"')) {
        return { rowCount: 3 };
      }
      return { rows: [] };
    });

    const bodyStream = { pipe: jest.fn() };
    sendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file-1.csv' }, { Key: 'file-2.csv' }] })
      .mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValue('row_fp,archive_flag\n1,true'),
        },
      })
      .mockResolvedValueOnce({ Body: bodyStream })
      .mockRejectedValueOnce(new Error('delete get object failed'));

    await mod.processDeleteFromS3('DAILY_CALL_REPORT', 17, 'prefix');

    expect(copyFromFromMock).toHaveBeenCalledWith(
      expect.stringContaining('COPY gg_india_sfe.temp_daily_call_detail_report_s3_delete')
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_success_sync_count: 'app_success_sync_count + 3',
        app_success_file_count: 'app_success_file_count + 1',
        app_processed_records_count: 'app_processed_records_count + 4',
      }),
      { where: { id: 17 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_fail_file_count: 'app_fail_file_count + 1',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 17 } }
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error In Updating Table Count',
      'delete after count failed'
    );
    expect(consoleLogSpy).toHaveBeenCalledWith('🎉 All deletion completed');
    expect(pgClientMock.end).toHaveBeenCalled();
  });

  test('processDeleteFromS3 handles before-sync count errors and rethrows inner processing failures after closing client', async () => {
    const mod = await importModule();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockRejectedValueOnce(new Error('delete before count failed'));
    sendMock.mockRejectedValueOnce(new Error('delete list failed'));

    await expect(mod.processDeleteFromS3('ASTRA_REPORT', 18, 'prefix')).rejects.toThrow(
      'delete list failed'
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error In Updating Table Count',
      'delete before count failed'
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Import error:',
      expect.objectContaining({ message: 'delete list failed' })
    );
    expect(pgClientMock.end).toHaveBeenCalled();
  });

  test('processDeleteFromS3 rethrows connection errors', async () => {
    const mod = await importModule();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 1 });
    pgClientMock.connect.mockRejectedValueOnce(new Error('delete connect failed'));

    await expect(mod.processDeleteFromS3('ASTRA_REPORT', 19, 'prefix')).rejects.toThrow(
      'delete connect failed'
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Import error:',
      expect.objectContaining({ message: 'delete connect failed' })
    );
  });

  test('delete flow records zero deleted rows when pg delete result is null', async () => {
    const mod = await importModule();
    jest.spyOn(console, 'log').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValueOnce({ total_record_count: 5 });
    pgClientMock.query.mockImplementation(async (sql) => {
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(row_fp) AS count') && sql.includes('"astra_report_s3"')) {
        if (!pgClientMock._deleteNullBeforeCount) {
          pgClientMock._deleteNullBeforeCount = true;
          return { rows: [{ count: 1 }] };
        }
        return { rows: [{ count: 1 }] };
      }
      if (typeof sql === 'string' && sql.includes('SELECT COUNT(*) AS count FROM gg_india_sfe.temp_astra_report_s3_delete')) {
        return { rows: [{ count: 2 }] };
      }
      if (typeof sql === 'string' && sql.includes('DELETE FROM gg_india_sfe."astra_report_s3"')) {
        return null;
      }
      return {};
    });
    sendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file-1.csv' }] })
      .mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValue('row_fp,archive_flag\n1,true'),
        },
      })
      .mockResolvedValueOnce({ Body: { pipe: jest.fn() } });

    await mod.processDeleteFromS3('ASTRA_REPORT', 20, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_success_file_count: 'app_success_file_count + 1',
        app_processed_records_count: 'app_processed_records_count + 2',
      }),
      { where: { id: 20 } }
    );
  });

  test('insertDataUsingS3 and deleteDataUsingS3 finalize failed logs when underlying processing throws', async () => {
    const mod = await importModule();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValue({ total_record_count: 1 });
    pgClientMock.connect.mockRejectedValueOnce(new Error('insert wrapper failure'));

    await mod.insertDataUsingS3('ASTRA_REPORT', 21, false, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'started' }),
      { where: { id: 21 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_status: 'failed',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 21 } }
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'error in insertDataUsingS3:',
      expect.objectContaining({ message: 'insert wrapper failure' })
    );

    dbMock.GbqAppS3SyncLogs.update.mockClear();
    dbMock.GbqAppS3SyncLogs.findOne.mockResolvedValue({ total_record_count: 1 });
    pgClientMock.connect.mockRejectedValueOnce(new Error('delete wrapper failure'));

    await mod.deleteDataUsingS3('ASTRA_REPORT', 22, 'prefix');

    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ app_status: 'started' }),
      { where: { id: 22 } }
    );
    expect(dbMock.GbqAppS3SyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({
        app_status: 'failed',
        app_fail_reason: expect.any(Object),
      }),
      { where: { id: 22 } }
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'error in deleteDataUsingS3:',
      expect.objectContaining({ message: 'delete wrapper failure' })
    );
  });
});
