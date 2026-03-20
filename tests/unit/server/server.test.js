import { jest } from '@jest/globals';

const SERVER_PATH = '../../../src/server.js';

describe('server startup', () => {
  let authenticate;
  let close;
  let replayPendingJobs;
  let shutdownWorkers;
  let initializeExpireSlowReportsCron;
  let initializeReportScheduleCron;
  let getReportScheduleCronStatus;
  let startMvGbqTrigger8MinCron;
  let loggerMock;
  let app;
  let expressMock;
  let listenMock;
  let closeServerMock;
  let processOnSpy;
  let exitSpy;
  let requestIdMiddlewareMock;
  let errorHandlerMock;

  const importServer = async (options = {}) => {
    jest.resetModules();
    process.env.RUN_SERVER_IN_TESTS = '0';

    authenticate = options.authenticate || jest.fn().mockResolvedValue(undefined);
    close = options.close || jest.fn().mockResolvedValue(undefined);
    replayPendingJobs = options.replayPendingJobs || jest.fn().mockResolvedValue(undefined);
    shutdownWorkers = options.shutdownWorkers || jest.fn().mockResolvedValue(undefined);
    initializeExpireSlowReportsCron =
      options.initializeExpireSlowReportsCron || jest.fn().mockResolvedValue(undefined);
    initializeReportScheduleCron =
      options.initializeReportScheduleCron || jest.fn().mockResolvedValue(undefined);
    getReportScheduleCronStatus =
      options.getReportScheduleCronStatus || jest.fn().mockReturnValue({ isRunning: true });
    startMvGbqTrigger8MinCron =
      options.startMvGbqTrigger8MinCron || jest.fn().mockResolvedValue(undefined);
    loggerMock = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
    };
    closeServerMock = jest.fn((cb) => cb && cb());
    listenMock = jest.fn((port, cb) => {
      cb?.();
      return { close: closeServerMock };
    });
    app = {
      use: jest.fn(),
      set: jest.fn(),
      get: jest.fn(),
      listen: listenMock,
    };
    expressMock = jest.fn(() => app);
    expressMock.json = jest.fn(() => jest.fn());
    expressMock.urlencoded = jest.fn(() => jest.fn());
    expressMock.static = jest.fn(() => jest.fn());

    processOnSpy = jest.spyOn(process, 'on').mockImplementation(jest.fn());
    exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => undefined);
    requestIdMiddlewareMock = jest.fn((req, res, next) => next && next());
    errorHandlerMock = jest.fn();

    jest.unstable_mockModule('express', () => ({ default: expressMock }));
    jest.unstable_mockModule('helmet', () => ({
      default: jest.fn(() => (req, res, next) => next && next()),
    }));
    jest.unstable_mockModule('cors', () => ({
      default: jest.fn(() => (req, res, next) => next && next()),
    }));
    jest.unstable_mockModule('compression', () => ({
      default: jest.fn(() => (req, res, next) => next && next()),
    }));
    jest.unstable_mockModule('swagger-ui-express', () => ({
      default: {
        serve: jest.fn(),
        setup: jest.fn(() => (req, res, next) => next && next()),
      },
    }));
    jest.unstable_mockModule('../../../src/config/env.js', () => ({
      env: {
        CORS_ORIGIN: 'http://localhost:3000, http://localhost:3001',
        PORT: 4000,
        NODE_ENV: options.nodeEnv || 'test',
        API_VERSION: 'v1',
      },
    }));
    jest.unstable_mockModule('../../../src/config/swagger.js', () => ({
      swaggerSpec: { openapi: '3.0.0' },
    }));
    jest.unstable_mockModule('../../../src/config/database.js', () => ({
      sequelize: { authenticate, close },
    }));
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('../../../src/middleware/requestId.js', () => ({
      requestIdMiddleware: requestIdMiddlewareMock,
    }));
    jest.unstable_mockModule('../../../src/middleware/errorHandler.js', () => ({
      errorHandler: errorHandlerMock,
    }));
    jest.unstable_mockModule('../../../src/routes/index.js', () => ({
      default: jest.fn((req, res, next) => next && next()),
    }));
    jest.unstable_mockModule(
      '../../../src/modules/materialized-view/crons/mv-gbq-trigger-8min.cron.js',
      () => ({
        startMvGbqTrigger8MinCron,
      })
    );
    jest.unstable_mockModule('../../../src/services/export-queue.service.js', () => ({
      replayPendingJobs,
      shutdownWorkers,
    }));
    jest.unstable_mockModule(
      '../../../src/modules/cron-jobs/crons/expire-slow-reports.cron.js',
      () => ({
        initializeCronJob: initializeExpireSlowReportsCron,
      })
    );
    jest.unstable_mockModule(
      '../../../src/modules/cron-jobs/crons/report-schedule.cron.js',
      () => ({
        initializeCronJob: initializeReportScheduleCron,
        getCronJobStatus: getReportScheduleCronStatus,
      })
    );
    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {},
    }));
    jest.unstable_mockModule('../../../src/modules/materialized-view/crons/refresh-astra-report.cron.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/materialized-view/crons/refresh-sample-and-promo-report.cron.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/materialized-view/crons/refresh-chemist-masters-report.cron.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/materialized-view/crons/refresh-daily-call-detail-report.cron.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/materialized-view/crons/refresh-call-and-rcpa-status-report.cron.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/gbq-s3-data-sync/crons/uploadDeltaDataGbq.crons.js', () => ({}));
    jest.unstable_mockModule('../../../src/modules/gbq-s3-data-sync/crons/gbqS3Import.cron.js', () => ({}));
    jest.unstable_mockModule('dotenv/config', () => ({}));

    return import(SERVER_PATH);
  };

  afterEach(() => {
    processOnSpy?.mockRestore();
    exitSpy?.mockRestore();
    delete process.env.RUN_SERVER_IN_TESTS;
  });

  test('configures express and starts server successfully', async () => {
    await importServer();
    await new Promise((resolve) => setImmediate(resolve));

    expect(app.set).toHaveBeenCalledWith('trust proxy', 1);
    expect(app.use).toHaveBeenCalled();
    expect(app.get).toHaveBeenCalledWith('/api-docs.json', expect.any(Function));
    expect(app.get).toHaveBeenCalledWith('/', expect.any(Function));
    expect(authenticate).toHaveBeenCalledTimes(1);
    expect(replayPendingJobs).toHaveBeenCalledTimes(1);
    expect(initializeExpireSlowReportsCron).toHaveBeenCalledTimes(1);
    expect(initializeReportScheduleCron).toHaveBeenCalledTimes(1);
    expect(getReportScheduleCronStatus).toHaveBeenCalledTimes(1);
    expect(startMvGbqTrigger8MinCron).toHaveBeenCalledTimes(1);
    expect(listenMock).toHaveBeenCalledWith(4000, expect.any(Function));
    expect(processOnSpy).toHaveBeenCalledWith('SIGTERM', expect.any(Function));
    expect(processOnSpy).toHaveBeenCalledWith('SIGINT', expect.any(Function));
  });

  test('serves api-docs json, redirects root, and returns 404 payload', async () => {
    await importServer();
    await new Promise((resolve) => setImmediate(resolve));

    const apiDocsHandler = app.get.mock.calls.find((call) => call[0] === '/api-docs.json')[1];
    const rootHandler = app.get.mock.calls.find((call) => call[0] === '/')[1];
    const notFoundHandler = app.use.mock.calls[app.use.mock.calls.length - 2][0];

    const apiRes = { setHeader: jest.fn(), send: jest.fn() };
    apiDocsHandler({}, apiRes);
    expect(apiRes.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(apiRes.send).toHaveBeenCalledWith({ openapi: '3.0.0' });

    const rootRes = { redirect: jest.fn() };
    rootHandler({}, rootRes);
    expect(rootRes.redirect).toHaveBeenCalledWith('/api-docs');

    const jsonMock = jest.fn();
    const statusMock = jest.fn(() => ({ json: jsonMock }));
    notFoundHandler({ requestId: 'req-404' }, { status: statusMock });
    expect(statusMock).toHaveBeenCalledWith(404);
    expect(jsonMock).toHaveBeenCalledWith({
      success: false,
      error: {
        message: 'Route not found',
        code: 'NOT_FOUND',
      },
      requestId: 'req-404',
    });
  });

  test('logs non-fatal startup sub-step failures and continues listening', async () => {
    await importServer({
      replayPendingJobs: jest.fn().mockRejectedValue(new Error('replay failed')),
      initializeExpireSlowReportsCron: jest.fn().mockRejectedValue(new Error('expire failed')),
      initializeReportScheduleCron: jest.fn().mockRejectedValue(new Error('schedule failed')),
      startMvGbqTrigger8MinCron: jest.fn().mockRejectedValue(new Error('mv failed')),
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to replay pending export jobs',
      expect.objectContaining({ error: 'replay failed' })
    );
    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to initialize slow report expiration cron job',
      expect.objectContaining({ error: 'expire failed' })
    );
    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to initialize report schedule cron job',
      expect.objectContaining({ error: 'schedule failed' })
    );
    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to start MV GBQ trigger cron',
      expect.objectContaining({ error: 'mv failed' })
    );
    expect(listenMock).toHaveBeenCalled();
  });

  test('development env still starts successfully', async () => {
    await importServer({ nodeEnv: 'development' });
    await new Promise((resolve) => setImmediate(resolve));

    expect(authenticate).toHaveBeenCalled();
    expect(listenMock).toHaveBeenCalled();
  });

  test('logs warn when reading report schedule status fails', async () => {
    await importServer({
      getReportScheduleCronStatus: jest.fn(() => {
        throw new Error('status failed');
      }),
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(loggerMock.warn).toHaveBeenCalledWith(
      'Failed to get report schedule cron status',
      { error: 'status failed' }
    );
  });

  test('shutdown handler closes server, workers and db; worker shutdown error is logged', async () => {
    await importServer({
      shutdownWorkers: jest.fn().mockRejectedValue(new Error('worker close failed')),
    });
    const shutdownHandler = processOnSpy.mock.calls.find((c) => c[0] === 'SIGTERM')[1];
    await shutdownHandler();
    await new Promise((resolve) => setImmediate(resolve));

    expect(closeServerMock).toHaveBeenCalled();
    expect(loggerMock.info).toHaveBeenCalledWith('Shutting down server...');
    expect(loggerMock.info).toHaveBeenCalledWith('HTTP server closed');
    expect(loggerMock.error).toHaveBeenCalledWith(
      'Error shutting down workers',
      { error: 'worker close failed' }
    );
    expect(close).toHaveBeenCalledTimes(1);
    expect(loggerMock.info).toHaveBeenCalledWith('Database connection closed');
    expect(exitSpy).toHaveBeenCalledWith(0);
  });

  test('startup failure logs and exits with code 1', async () => {
    await importServer({
      authenticate: jest.fn().mockRejectedValue(new Error('db down')),
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(loggerMock.error).toHaveBeenCalledWith('Failed to start server:', expect.any(Error));
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
