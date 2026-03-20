/**
 * Unit tests for s3-import.worker.js
 */
import { jest, beforeEach, afterEach } from '@jest/globals';

const WORKER_PATH = '../../../src/workers/s3-import.worker.js';

describe('s3-import.worker', () => {
  let parentPortPostMessageMock;
  let processExitMock;

  beforeEach(() => {
    jest.resetModules();
    parentPortPostMessageMock = jest.fn();
    processExitMock = jest.fn();
    process.exit = processExitMock;
  });

  afterEach(() => {
    if (process.exit.restore) process.exit.restore();
  });

  test('posts error and exits when fileKey is missing in workerData', async () => {
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { schema: 'public', table: 't' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/s3-download/services/s3-daily-call-import.service.js', () => ({
      runSingleFileCopyImport: jest.fn(),
    }));

    await import(WORKER_PATH);

    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      success: false,
      error: 'Missing required workerData: fileKey, schema, table',
    });
    expect(processExitMock).toHaveBeenCalledWith(1);
  });

  test('posts error and exits when schema is missing in workerData', async () => {
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { fileKey: 'key', table: 't' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/s3-download/services/s3-daily-call-import.service.js', () => ({
      runSingleFileCopyImport: jest.fn(),
    }));

    await import(WORKER_PATH);

    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      success: false,
      error: 'Missing required workerData: fileKey, schema, table',
    });
    expect(processExitMock).toHaveBeenCalledWith(1);
  });

  test('posts success with rowsImported when runSingleFileCopyImport resolves', async () => {
    const runSingleFileCopyImportMock = jest.fn().mockResolvedValue(100);
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { fileKey: 's3/key.csv', schema: 'public', table: 'daily_call_detail_report_s3', requestId: 'req-1' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/s3-download/services/s3-daily-call-import.service.js', () => ({
      runSingleFileCopyImport: runSingleFileCopyImportMock,
    }));

    await import(WORKER_PATH);

    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    expect(runSingleFileCopyImportMock).toHaveBeenCalledWith({
      schema: 'public',
      table: 'daily_call_detail_report_s3',
      key: 's3/key.csv',
      requestId: 'req-1',
    });
    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      success: true,
      rowsImported: 100,
      fileKey: 's3/key.csv',
    });
  });

  test('posts error when runSingleFileCopyImport rejects', async () => {
    const runSingleFileCopyImportMock = jest.fn().mockRejectedValue(new Error('S3 failed'));
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { fileKey: 'key', schema: 'public', table: 't' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/s3-download/services/s3-daily-call-import.service.js', () => ({
      runSingleFileCopyImport: runSingleFileCopyImportMock,
    }));

    await import(WORKER_PATH);

    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      success: false,
      error: 'S3 failed',
      fileKey: 'key',
    });
  });
});
