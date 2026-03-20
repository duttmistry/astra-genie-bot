import { EventEmitter } from 'events';
import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../src/modules/s3-download/controllers/download.controller.js';

describe('download.controller', () => {
  let errorResponseMock;
  let successResponseMock;
  let isS3ConfiguredMock;
  let listObjectKeysMock;
  let getObjectMock;
  let importDailyCallDetailFromS3Mock;
  let processDueSchedulesMock;
  let loggerMock;
  let dbMock;

  const importModule = async () => {
    jest.resetModules();
    errorResponseMock = jest.fn();
    successResponseMock = jest.fn();
    isS3ConfiguredMock = jest.fn().mockReturnValue(true);
    listObjectKeysMock = jest.fn();
    getObjectMock = jest.fn();
    importDailyCallDetailFromS3Mock = jest.fn().mockResolvedValue({
      success: true,
      filesProcessed: 1,
      totalRowsInserted: 5,
    });
    processDueSchedulesMock = jest.fn().mockResolvedValue({ processed: 2 });
    loggerMock = { info: jest.fn(), error: jest.fn() };
    dbMock = {
      ImportDailyCallDetailJobLogsUsingWorker: {
        findByPk: jest.fn(),
        findAll: jest.fn(),
      },
    };

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
      successResponse: successResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/s3-download/services/s3.service.js', () => ({
      getObject: getObjectMock,
      isS3Configured: isS3ConfiguredMock,
      listObjectKeys: listObjectKeysMock,
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/s3-download/services/s3-daily-call-import.service.js',
      () => ({
        importDailyCallDetailFromS3: importDailyCallDetailFromS3Mock,
      })
    );
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: dbMock,
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/schedule/services/schedule.service.js',
      () => ({
        processDueSchedules: processDueSchedulesMock,
      })
    );

    return import(MODULE_PATH);
  };

  const makeReqRes = () => {
    const res = {
      setHeader: jest.fn(),
    };
    return [{ requestId: 'r1', query: {}, params: {} }, res];
  };

  test('listKeys handles not-configured, success, service error, and configured error code', async () => {
    let mod = await importModule();
    let [req, res] = makeReqRes();
    isS3ConfiguredMock.mockReturnValueOnce(false);
    await mod.listKeys(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'S3 storage is not configured',
      503,
      'S3_NOT_CONFIGURED',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    req.query = { prefix: 'reports/', maxKeys: '5000' };
    listObjectKeysMock.mockResolvedValueOnce({ keys: ['a.csv'], truncated: true });
    await mod.listKeys(req, res);
    expect(listObjectKeysMock).toHaveBeenCalledWith({ prefix: 'reports/', maxKeys: 1000 });
    expect(successResponseMock).toHaveBeenCalled();

    mod = await importModule();
    [req, res] = makeReqRes();
    listObjectKeysMock.mockRejectedValueOnce({ code: 'S3_NOT_CONFIGURED', message: 'missing' });
    await mod.listKeys(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'missing',
      503,
      'S3_NOT_CONFIGURED',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    listObjectKeysMock.mockRejectedValueOnce(new Error('list failed'));
    await mod.listKeys(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'list failed',
      500,
      'S3_LIST_ERROR',
      'r1',
      req
    );
  });

  test('importDailyCallDetail parses options, triggers schedules, and handles failures', async () => {
    process.env.TRIGGER_REPORT_SCHEDULES_AFTER_IMPORT = '1';
    let mod = await importModule();
    let [req, res] = makeReqRes();
    req.query = {
      truncate: '1',
      batchSize: '8000',
      syncToDailyCallReportGbqSync: 'false',
      useWorkerPool: 'false',
      maxConcurrency: '20',
      useAdminWorkers: '1',
    };

    await mod.importDailyCallDetail(req, res);
    expect(importDailyCallDetailFromS3Mock).toHaveBeenCalledWith({
      truncateBeforeLoad: true,
      batchSize: 5000,
      requestId: 'r1',
      syncToDailyCallReportGbqSync: false,
      useWorkerPool: false,
      maxConcurrency: 12,
      useAdminWorkers: true,
    });
    await new Promise((resolve) => setImmediate(resolve));
    expect(processDueSchedulesMock).toHaveBeenCalled();

    mod = await importModule();
    [req, res] = makeReqRes();
    process.env.TRIGGER_REPORT_SCHEDULES_AFTER_IMPORT = '1';
    processDueSchedulesMock.mockRejectedValueOnce(new Error('schedule failed'));
    await mod.importDailyCallDetail(req, res);
    await new Promise((resolve) => setImmediate(resolve));
    expect(loggerMock.error).toHaveBeenCalledWith(
      '[S3 Import] Failed to process report schedules after import',
      expect.objectContaining({ requestId: 'r1', error: 'schedule failed' })
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    importDailyCallDetailFromS3Mock.mockResolvedValueOnce({
      success: false,
      error: 'import failed',
    });
    await mod.importDailyCallDetail(req, res);
    await new Promise((resolve) => setImmediate(resolve));
    expect(loggerMock.error).toHaveBeenCalledWith(
      '[S3 Import] Background import failed',
      expect.objectContaining({ requestId: 'r1', error: 'import failed' })
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    importDailyCallDetailFromS3Mock.mockRejectedValueOnce(new Error('background blew up'));
    await mod.importDailyCallDetail(req, res);
    await new Promise((resolve) => setImmediate(resolve));
    expect(loggerMock.error).toHaveBeenCalledWith(
      '[S3 Import] Background import error',
      expect.objectContaining({ requestId: 'r1', error: 'background blew up' })
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    isS3ConfiguredMock.mockReturnValueOnce(false);
    await mod.importDailyCallDetail(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'S3 storage is not configured',
      503,
      'S3_NOT_CONFIGURED',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    successResponseMock.mockImplementationOnce(() => {
      throw new Error('send failed');
    });
    await mod.importDailyCallDetail(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'send failed',
      500,
      'S3_IMPORT_ERROR',
      'r1',
      req
    );
  });

  test('getImportJobLogs handles by-id, not-found, list, and service error', async () => {
    const mod = await importModule();
    let [req, res] = makeReqRes();
    req.params = { id: '10' };
    dbMock.ImportDailyCallDetailJobLogsUsingWorker.findByPk.mockResolvedValueOnce({
      toJSON: () => ({ id: 10 }),
    });
    await mod.getImportJobLogs(req, res);
    expect(successResponseMock).toHaveBeenCalledWith(res, { id: 10 }, 200, 'r1', req);

    [req, res] = makeReqRes();
    req.params = { id: '11' };
    dbMock.ImportDailyCallDetailJobLogsUsingWorker.findByPk.mockResolvedValueOnce(null);
    await mod.getImportJobLogs(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Import job log not found',
      404,
      'NOT_FOUND',
      'r1',
      req
    );

    [req, res] = makeReqRes();
    req.query = { limit: '500' };
    dbMock.ImportDailyCallDetailJobLogsUsingWorker.findAll.mockResolvedValueOnce([
      { toJSON: () => ({ id: 1 }) },
    ]);
    await mod.getImportJobLogs(req, res);
    expect(dbMock.ImportDailyCallDetailJobLogsUsingWorker.findAll).toHaveBeenCalledWith({
      order: [['job_started_at', 'DESC']],
      limit: 100,
    });

    [req, res] = makeReqRes();
    dbMock.ImportDailyCallDetailJobLogsUsingWorker.findAll.mockRejectedValueOnce(
      new Error('logs failed')
    );
    await mod.getImportJobLogs(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'logs failed',
      500,
      'LOGS_ERROR',
      'r1',
      req
    );
  });

  test('downloadFile handles missing config, missing key, success, not found, configured error, and generic error', async () => {
    let mod = await importModule();
    let [req, res] = makeReqRes();
    isS3ConfiguredMock.mockReturnValueOnce(false);
    await mod.downloadFile(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'S3 storage is not configured',
      503,
      'S3_NOT_CONFIGURED',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    await mod.downloadFile(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Missing required parameter: key (S3 object key)',
      400,
      'VALIDATION_ERROR',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    req.params = { key: 'reports/test.csv' };
    const body = { pipe: jest.fn() };
    getObjectMock.mockResolvedValueOnce({
      Body: body,
      ContentType: 'text/csv',
      ContentLength: 123,
      ContentDisposition: '',
    });
    await mod.downloadFile(req, res);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Length', 123);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="test.csv"'
    );
    expect(body.pipe).toHaveBeenCalledWith(res);

    mod = await importModule();
    [req, res] = makeReqRes();
    req.query = { key: 'missing.csv' };
    getObjectMock.mockRejectedValueOnce({ name: 'NoSuchKey' });
    await mod.downloadFile(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'File not found',
      404,
      'NOT_FOUND',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    req.query = { key: 'x.csv' };
    getObjectMock.mockRejectedValueOnce({ code: 'S3_NOT_CONFIGURED', message: 's3 missing' });
    await mod.downloadFile(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      's3 missing',
      503,
      'S3_NOT_CONFIGURED',
      'r1',
      req
    );

    mod = await importModule();
    [req, res] = makeReqRes();
    req.query = { key: 'x.csv' };
    getObjectMock.mockRejectedValueOnce(new Error('download failed'));
    await mod.downloadFile(req, res);
    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'download failed',
      500,
      'S3_DOWNLOAD_ERROR',
      'r1',
      req
    );
  });
});
