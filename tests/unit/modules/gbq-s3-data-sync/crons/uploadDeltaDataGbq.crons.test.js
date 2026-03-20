import { EventEmitter } from 'events';
import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/gbq-s3-data-sync/crons/uploadDeltaDataGbq.crons.js';

describe('uploadDeltaDataGbq.crons', () => {
  let scheduleMock;
  let StorageMock;
  let ClientMock;
  let loggerMock;
  let dbMock;
  let fakeBucket;
  let fakeFile;
  let copyToMock;
  let clientInstance;

  const importModule = async () => {
    jest.resetModules();

    scheduleMock = jest.fn();
    fakeFile = {
      createWriteStream: jest.fn(),
      download: jest.fn().mockResolvedValue(undefined),
    };
    fakeBucket = {
      getFiles: jest.fn().mockResolvedValue([[]]),
      deleteFiles: jest.fn().mockResolvedValue(undefined),
      file: jest.fn(() => fakeFile),
    };
    StorageMock = jest.fn(() => ({
      bucket: jest.fn(() => fakeBucket),
    }));
    clientInstance = {
      connect: jest.fn().mockResolvedValue(undefined),
      end: jest.fn().mockResolvedValue(undefined),
      query: jest.fn(),
    };
    ClientMock = jest.fn(() => clientInstance);
    copyToMock = jest.fn((sql) => sql);
    loggerMock = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    dbMock = {
      AstraReportS3: { count: jest.fn().mockResolvedValue(0) },
      GbqHashkeySyncLogs: {
        create: jest.fn().mockResolvedValue({
          toJSON: () => ({ id: 1 }),
        }),
        update: jest.fn().mockResolvedValue([1]),
      },
    };

    jest.unstable_mockModule('node-cron', () => ({
      default: { schedule: scheduleMock },
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: {
        GCS_FOLDER_NAME: 'ASTRA-GENIE',
        GCS_PROJECT_ID: 'project',
        GCS_APPLICATION_CREDENTIALS: 'creds.json',
        GCS_BUCKET_NAME: 'bucket',
        DB_HOST: 'host',
        DB_USER: 'user',
        DB_PORT: '5432',
        DB_SCHEMA: 'gg_india_sfe',
        DB_PASSWORD: 'pass',
        DB_NAME: 'db',
        DELTA_LOAD_PROVIDE_SCHEDULE: '30 12 * * *',
      },
    }));
    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: dbMock,
    }));
    jest.unstable_mockModule('@google-cloud/storage', () => ({
      Storage: StorageMock,
    }));
    jest.unstable_mockModule('moment', () => ({
      default: () => ({
        format: () => '20260319',
      }),
    }));
    jest.unstable_mockModule('pg', () => ({
      Client: ClientMock,
    }));
    jest.unstable_mockModule('pg-copy-streams', () => ({
      to: copyToMock,
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));

    return import(MODULE_PATH);
  };

  test('schedules cron at import time', async () => {
    await importModule();

    expect(scheduleMock).toHaveBeenCalledWith(
      '30 12 * * *',
      expect.any(Function),
      { timezone: 'Asia/Kolkata' }
    );
  });

  test('prepareDeltaFilesToProvide completes with zero records and updates log', async () => {
    const mod = await importModule();

    await mod.prepareDeltaFilesToProvide('astra_report');

    expect(dbMock.AstraReportS3.count).toHaveBeenCalledWith({ col: 'row_fp' });
    expect(dbMock.GbqHashkeySyncLogs.create).toHaveBeenCalled();
    expect(dbMock.GbqHashkeySyncLogs.update).toHaveBeenCalled();
    expect(loggerMock.warn).toHaveBeenCalledWith(
      'No records found in table, skipping file upload',
      expect.objectContaining({ report_type: 'astra_report' })
    );
  });

  test('deleteFilesByPrefix returns zero when no files are present', async () => {
    const mod = await importModule();
    fakeBucket.getFiles.mockResolvedValueOnce([[]]);

    const count = await mod.deleteFilesByPrefix('prefix');

    expect(count).toBe(0);
    expect(loggerMock.info).toHaveBeenCalledWith('No files found for deletion', { prefix: 'prefix' });
  });

  test('deleteFilesByPrefix deletes files and returns count', async () => {
    const mod = await importModule();
    fakeBucket.getFiles.mockResolvedValueOnce([[{ name: 'a' }, { name: 'b' }]]);

    const count = await mod.deleteFilesByPrefix('prefix');

    expect(count).toBe(2);
    expect(fakeBucket.deleteFiles).toHaveBeenCalledWith({ prefix: 'prefix' });
    expect(loggerMock.info).toHaveBeenCalledWith(
      'Files deleted from GCS successfully',
      { prefix: 'prefix', deleted_count: 2 }
    );
  });

  test('getBucket builds storage bucket from env config', async () => {
    const mod = await importModule();

    const bucket = mod.getBucket();

    expect(StorageMock).toHaveBeenCalled();
    expect(bucket).toBe(fakeBucket);
  });

  test('downloadFile downloads a fixed file and logs success', async () => {
    const mod = await importModule();

    await mod.downloadFile();

    expect(fakeBucket.file).toHaveBeenCalledWith('ASTRA-GENIE/GGI_HASHKEY_ASTRA_REPORT_20260225_2.csv');
    expect(fakeFile.download).toHaveBeenCalledWith(
      expect.objectContaining({ destination: expect.stringContaining('report.csv') })
    );
    expect(loggerMock.info).toHaveBeenCalledWith(
      'File downloaded successfully',
      expect.objectContaining({ source: 'ASTRA-GENIE/GGI_HASHKEY_ASTRA_REPORT_20260225_2.csv' })
    );
  });

  test('prepareDeltaFilesToProvide creates a processing log when records exist and falls back to failed status on stream error', async () => {
    const mod = await importModule();
    dbMock.AstraReportS3.count.mockResolvedValueOnce(60000);
    fakeBucket.getFiles.mockResolvedValueOnce([[{ name: 'old.csv' }]]);
    const fakeCopyStream = new (await import('events')).EventEmitter();
    fakeCopyStream.pipe = jest.fn((dest) => {
      setImmediate(() => {
        dest.emit('finish');
      });
      return dest;
    });
    const gcsStream = new (await import('events')).EventEmitter();
    fakeFile.createWriteStream.mockReturnValue(gcsStream);
    clientInstance.query
      .mockResolvedValueOnce({ rows: [{ count: 50000 }] })
      .mockReturnValueOnce(fakeCopyStream)
      .mockResolvedValueOnce({ rows: [{ last_id: 50000 }] })
      .mockReturnValueOnce(fakeCopyStream)
      .mockResolvedValueOnce({ rows: [{ last_id: 60000 }] });
    dbMock.GbqHashkeySyncLogs.create.mockResolvedValueOnce({
      toJSON: () => ({ id: 44 }),
    });

    await mod.prepareDeltaFilesToProvide('astra_report');

    expect(dbMock.GbqHashkeySyncLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        report_type: 'astra_report',
        batch_size: 50000,
        total_files_to_upload: 2,
        total_records: 60000,
      })
    );
    expect(ClientMock).toHaveBeenCalled();
    expect(dbMock.GbqHashkeySyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'failed' }),
      { where: { id: 44 } }
    );
  });

  test('prepareDeltaFilesToProvide creates failed log when outer flow throws before jobLogId exists', async () => {
    const mod = await importModule();
    dbMock.AstraReportS3.count.mockRejectedValueOnce(new Error('count failed'));
    dbMock.GbqHashkeySyncLogs.create.mockResolvedValueOnce({
      toJSON: () => ({ id: 55 }),
    });

    await mod.prepareDeltaFilesToProvide('astra_report');

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Hash key file upload failed',
      expect.objectContaining({ report_type: 'astra_report', error: 'count failed' })
    );
    expect(dbMock.GbqHashkeySyncLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        report_type: 'astra_report',
        batch_size: 0,
        total_files_to_upload: 0,
        total_records: 0,
      })
    );
    expect(dbMock.GbqHashkeySyncLogs.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'failed' }),
      { where: { id: 55 } }
    );
  });

  test('createLog and update helpers delegate to GbqHashkeySyncLogs', async () => {
    const mod = await importModule();

    const log = await mod.createLog('astra_report', 10, 2, 20);
    await mod.updateTableOnFileUpload(1, 1);
    await mod.updateTableOnFailOrSuccess(1, 'completed');

    expect(log).toEqual({ id: 1 });
    expect(dbMock.GbqHashkeySyncLogs.update).toHaveBeenCalledTimes(2);
  });

  test('cronCoreLogic logs start and completion', async () => {
    const mod = await importModule();
    dbMock.AstraReportS3.count.mockResolvedValue(0);
    dbMock.DailyCallDetailReportS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.CallAndRcpaStatusReportS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.SampleAndPromoReportS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.CampaignReportS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.PCHierarchy = { count: jest.fn().mockResolvedValue(0) };
    dbMock.VwAstraChrtDivisionKpiMstrData = { count: jest.fn().mockResolvedValue(0) };
    dbMock.ChemistMastersS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.RcpaReportS3 = { count: jest.fn().mockResolvedValue(0) };
    dbMock.HcpMastersS3 = { count: jest.fn().mockResolvedValue(0) };

    await mod.cronCoreLogic();

    expect(loggerMock.info).toHaveBeenCalledWith(
      'Hash key file generation CRON job started',
      expect.any(Object)
    );
    expect(loggerMock.info).toHaveBeenCalledWith(
      'Hash key file generation CRON job completed',
      expect.any(Object)
    );
  });
});
