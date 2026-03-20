import { Readable } from 'stream';
import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../src/modules/s3-download/controllers/s3-import.controller.js';

describe('s3-import.controller', () => {
  let clientQueryMock;
  let clientConnectMock;
  let clientEndMock;
  let s3SendMock;
  let pipelineMock;
  let modelCreateMock;
  let modelUpdateMock;
  let literalMock;

  const importModule = async () => {
    jest.resetModules();
    clientQueryMock = jest.fn().mockResolvedValue(undefined);
    clientConnectMock = jest.fn().mockResolvedValue(undefined);
    clientEndMock = jest.fn().mockResolvedValue(undefined);
    s3SendMock = jest.fn();
    pipelineMock = jest.fn().mockResolvedValue(undefined);
    modelCreateMock = jest.fn().mockResolvedValue({ id: 11 });
    modelUpdateMock = jest.fn().mockResolvedValue(undefined);
    literalMock = jest.fn((v) => v);

    jest.unstable_mockModule('pg', () => ({
      Client: jest.fn(() => ({
        connect: clientConnectMock,
        query: clientQueryMock,
        end: clientEndMock,
      })),
    }));
    jest.unstable_mockModule('pg-copy-streams', () => ({
      default: { from: jest.fn((sql) => sql) },
    }));
    jest.unstable_mockModule('@aws-sdk/client-s3', () => ({
      S3Client: jest.fn(() => ({ send: s3SendMock })),
      GetObjectCommand: jest.fn((x) => x),
      ListObjectsV2Command: jest.fn((x) => x),
    }));
    jest.unstable_mockModule('stream/promises', () => ({
      pipeline: pipelineMock,
    }));
    jest.unstable_mockModule('../../../../src/config/env.js', () => ({
      env: {
        DB_HOST: 'host',
        DB_USER: 'user',
        DB_PORT: '5432',
        DB_SCHEMA: 'gg_india_sfe',
        DB_PASSWORD: 'pass',
        DB_NAME: 'db',
        AWS_S3_BUCKET: 'bucket',
        S3_DAILY_CALL_DETAIL_PREFIX: 'ASTRA_GENIE_CALL_DETAIL',
      },
    }));
    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        ImportDailyCallDetailJobLogsUsingWorker: {
          create: modelCreateMock,
          update: modelUpdateMock,
        },
        sequelize: {
          literal: literalMock,
        },
      },
    }));
    jest.unstable_mockModule('uuid', () => ({
      v4: () => 'uuid-1',
    }));

    return import(MODULE_PATH);
  };

  test('getColumnList quotes headers and escapes double quotes', async () => {
    const mod = await importModule();
    s3SendMock.mockResolvedValueOnce({
      Body: {
        transformToString: jest.fn().mockResolvedValue('col1,co"l2\n1,2'),
      },
    });

    const result = await mod.getColumnList('file.csv');
    expect(result).toBe('"col1","co""l2"');
  });

  test('job log helpers handle missing ids and emit updates', async () => {
    const mod = await importModule();

    await expect(
      mod.createImportJobLog({
        requestId: 'r1',
        totalFilesCount: 2,
        truncateBeforeLoad: true,
        syncToDailyCallReportGbqSync: false,
        s3Prefix: 'prefix',
        useWorkerPool: false,
        maxConcurrency: 0,
        useAdminWorkers: false,
      })
    ).resolves.toBe(11);

    await mod.finalizeImportJobLog(null, { status: 'completed' });
    await mod.updateJobLogProgress(null, { recordsDelta: 1 });
    await mod.updateJobLogProgress(11, { recordsDelta: 2, filesDelta: 1 });

    expect(modelCreateMock).toHaveBeenCalled();
    expect(modelUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_records_inserted: 'total_records_inserted + 2',
        files_processed: 'files_processed + 1',
      }),
      { where: { id: 11 } }
    );
  });

  test('importCsvFromS3 returns early when no files are found', async () => {
    const mod = await importModule();
    s3SendMock.mockResolvedValueOnce({ Contents: [] });

    await expect(mod.importCsvFromS3()).resolves.toBeUndefined();
    expect(clientConnectMock).toHaveBeenCalled();
    expect(clientEndMock).not.toHaveBeenCalled();
  });

  test('importCsvFromS3 processes one file and completes the job log', async () => {
    const mod = await importModule();
    clientQueryMock
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce('copy-stream');
    s3SendMock
      .mockResolvedValueOnce({ Contents: [{ Key: 'file1.csv' }] })
      .mockResolvedValueOnce({
        Body: { transformToString: jest.fn().mockResolvedValue('col1,col2\n') },
      })
      .mockResolvedValueOnce({
        Body: Readable.from(['1,2\n']),
      });

    await mod.importCsvFromS3();

    expect(modelCreateMock).toHaveBeenCalled();
    expect(clientQueryMock).toHaveBeenCalledWith(
      'TRUNCATE TABLE gg_india_sfe.daily_call_detail_report_s3;'
    );
    expect(pipelineMock).toHaveBeenCalled();
    expect(modelUpdateMock).toHaveBeenCalled();
    expect(clientEndMock).toHaveBeenCalled();
  });

  test('importDailyCallDetailFromS3 returns success response even when import logs an internal failure', async () => {
    let mod = await importModule();
    let req = {};
    let res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
    s3SendMock.mockResolvedValueOnce({ Contents: [] });

    await mod.importDailyCallDetailFromS3(req, res);
    expect(res.json).toHaveBeenCalledWith({ message: 'Import started. Check logs for progress.' });

    mod = await importModule();
    req = {};
    res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
    clientConnectMock.mockRejectedValueOnce(new Error('connect failed'));

    await mod.importDailyCallDetailFromS3(req, res);
    expect(res.json).toHaveBeenCalledWith({ message: 'Import started. Check logs for progress.' });
  });
});
