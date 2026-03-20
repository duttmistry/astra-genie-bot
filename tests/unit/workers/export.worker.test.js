import { jest, beforeEach, afterEach } from '@jest/globals';

const WORKER_PATH = '../../../src/workers/export.worker.js';

describe('export.worker', () => {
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

  it('posts failed message and exits when jobId is missing in workerData', async () => {
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { email: 'user@test.com' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/reports/core/report-handlers.js', () => ({}));

    await import(WORKER_PATH);

    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      jobId: undefined,
      status: 'failed',
      error: 'Missing required jobId or email in workerData',
    });
    expect(processExitMock).toHaveBeenCalledWith(1);
  });

  it('posts failed message and exits when email is missing in workerData', async () => {
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: { jobId: 'job-1' },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/reports/core/report-handlers.js', () => ({}));

    await import(WORKER_PATH);

    expect(parentPortPostMessageMock).toHaveBeenCalledWith({
      jobId: 'job-1',
      status: 'failed',
      error: 'Missing required jobId or email in workerData',
    });
    expect(processExitMock).toHaveBeenCalledWith(1);
  });

  it('posts failed message when handler is not registered for reportKey', async () => {
    const getReportHandlerMock = jest.fn().mockReturnValue(null);
    jest.unstable_mockModule('worker_threads', () => ({
      workerData: {
        jobId: 'job-1',
        email: 'user@test.com',
        reportKey: 'nonexistent_report',
        filters: {},
      },
      parentPort: { postMessage: parentPortPostMessageMock },
    }));
    jest.unstable_mockModule('../../../src/modules/reports/core/report-handlers.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/reports/core/report-registry.js', () => ({
      getReportHandler: getReportHandlerMock,
    }));
    jest.unstable_mockModule('../../../src/modules/reports/services/astra-report.service.js', () => ({
      getAdminPositionFromEmail: jest.fn().mockResolvedValue(null),
      getPositionFromEmail: jest.fn().mockResolvedValue({
        role: 'PSR',
        tmPositionCodes: ['10'],
      }),
    }));

    await import(WORKER_PATH);

    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    expect(getReportHandlerMock).toHaveBeenCalledWith('nonexistent_report');
    const failedCall = parentPortPostMessageMock.mock.calls.find(
      (c) => c[0]?.status === 'failed' && c[0]?.error?.includes('No handler registered')
    );
    expect(failedCall).toBeDefined();
  });
});
