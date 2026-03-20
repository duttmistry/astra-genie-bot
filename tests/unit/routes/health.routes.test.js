import { jest } from '@jest/globals';

const ROUTES_PATH = '../../../src/routes/health.routes.js';

describe('health.routes', () => {
  let router;
  let authenticateMock;
  let dbAuthenticateMock;
  let execMock;
  let parseMigrationOutputMock;
  let parseSeederOutputMock;
  let successResponseMock;
  let errorResponseMock;
  let loggerMock;

  const makeRes = () => ({
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  });

  const getHandler = (path) =>
    router.stack.find((l) => l.route?.path === path && l.route?.methods?.get).route.stack[0].handle;

  const importRoutes = async () => {
    jest.resetModules();

    authenticateMock = jest.fn();
    dbAuthenticateMock = jest.fn();
    execMock = jest.fn();
    parseMigrationOutputMock = jest.fn();
    parseSeederOutputMock = jest.fn();
    loggerMock = { error: jest.fn() };
    successResponseMock = jest.fn((res, data, status) =>
      res.status(status).json({ success: true, data })
    );
    errorResponseMock = jest.fn((res, message, status, code) =>
      res.status(status).json({ success: false, message, code })
    );

    jest.unstable_mockModule('../../../src/config/database.js', () => ({
      sequelize: { authenticate: authenticateMock },
    }));
    jest.unstable_mockModule('../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule('child_process', () => ({
      exec: execMock,
    }));
    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        sequelize: {
          authenticate: dbAuthenticateMock,
          config: { database: 'astra_test' },
        },
      },
    }));
    jest.unstable_mockModule('../../../src/utils/migration.util.js', () => ({
      parseMigrationOutput: parseMigrationOutputMock,
      parseSeederOutput: parseSeederOutputMock,
    }));
    jest.unstable_mockModule('fs', () => ({
      default: {
        readFileSync: jest.fn(() => JSON.stringify({ version: '9.9.9' })),
      },
    }));

    const mod = await import(ROUTES_PATH);
    router = mod.default;
  };

  test('registers expected GET routes', async () => {
    await importRoutes();

    const routes = router.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
    expect(routes).toEqual(
      expect.arrayContaining([
        '/',
        '/check-db-connection',
        '/run-migration',
        '/undo-migration',
        '/undo-all-migration',
        '/run-seeder',
        '/undo-seeder',
        '/undo-all-seeder',
      ])
    );
  });

  test('GET / returns healthy payload when database is connected', async () => {
    await importRoutes();
    authenticateMock.mockResolvedValueOnce(undefined);
    const res = makeRes();

    await getHandler('/')({ requestId: 'r1' }, res);

    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      expect.objectContaining({
        status: 'healthy',
        version: '9.9.9',
        services: { database: 'connected' },
      }),
      200,
      'r1',
      expect.any(Object)
    );
    expect(res.statusCode).toBe(200);
  });

  test('GET / returns database-disconnected response when authenticate fails', async () => {
    await importRoutes();
    authenticateMock.mockRejectedValueOnce(new Error('db down'));
    const res = makeRes();

    await getHandler('/')({ requestId: 'r2' }, res);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      success: false,
      data: expect.objectContaining({
        status: 'unhealthy',
        services: { database: 'disconnected' },
      }),
      error: {
        message: 'Database connection failed',
        code: 'DB_CONNECTION_FAILED',
      },
    });
  });

  test('GET / returns generic failure when outer handler throws', async () => {
    await importRoutes();
    authenticateMock.mockResolvedValueOnce(undefined);
    successResponseMock.mockImplementationOnce(() => {
      throw new Error('response failed');
    });
    const res = makeRes();

    await getHandler('/')({ requestId: 'r3' }, res);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      success: false,
      message: 'Health check failed',
    });
  });

  test('GET /check-db-connection returns success payload', async () => {
    await importRoutes();
    dbAuthenticateMock.mockResolvedValueOnce(undefined);
    const res = makeRes();

    await getHandler('/check-db-connection')({ requestId: 'r4' }, res);

    expect(successResponseMock).toHaveBeenCalledWith(
      res,
      'Database connected (astra_test)',
      200,
      'r4'
    );
  });

  test('GET /check-db-connection returns error response on failure', async () => {
    await importRoutes();
    dbAuthenticateMock.mockRejectedValueOnce(new Error('no db'));
    const res = makeRes();

    await getHandler('/check-db-connection')({ requestId: 'r5' }, res);

    expect(errorResponseMock).toHaveBeenCalledWith(
      res,
      'Database connection failed: no db',
      500,
      'DB_CONNECTION_FAILED',
      'r5',
      expect.any(Object)
    );
  });

  test('migration routes run commands and return parsed success output', async () => {
    await importRoutes();
    parseMigrationOutputMock.mockReturnValue({
      raw: 'migration logs',
      summary: { executed: 1, reverted: 0, skipped: 0, failed: 0 },
      details: [{ name: '001', status: 'executed' }],
    });

    for (const path of ['/run-migration', '/undo-migration', '/undo-all-migration']) {
      const res = makeRes();
      execMock.mockImplementationOnce((command, options, callback) => callback(null, 'stdout', ''));

      await getHandler(path)({}, res);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Migration completed');
    }

    expect(execMock.mock.calls.map((call) => call[0])).toEqual([
      'npm run migrate',
      'npm run migrate:undo',
      'npm run migrate:undo:all',
    ]);
  });

  test('migration routes return 500 when command fails', async () => {
    await importRoutes();
    const res = makeRes();
    execMock.mockImplementationOnce((command, options, callback) =>
      callback(new Error('migration failed'), '', 'stderr output')
    );

    await getHandler('/run-migration')({}, res);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      success: false,
      message: 'Migration failed',
      error: 'migration failed',
      details: 'stderr output',
    });
  });

  test('migration routes use null details when stderr is empty', async () => {
    await importRoutes();
    const res = makeRes();
    execMock.mockImplementationOnce((command, options, callback) =>
      callback(new Error('migration failed'), '', '')
    );

    await getHandler('/undo-migration')({}, res);

    expect(res.body.details).toBeNull();
  });

  test('seeder routes run commands and return parsed success output', async () => {
    await importRoutes();
    parseSeederOutputMock.mockReturnValue({
      raw: 'seeder logs',
      summary: { executed: 1, reverted: 0, skipped: 0, failed: 0 },
      details: [{ name: 'seed', status: 'executed' }],
    });

    for (const path of ['/run-seeder', '/undo-seeder', '/undo-all-seeder']) {
      const res = makeRes();
      execMock.mockImplementationOnce((command, options, callback) => callback(null, 'stdout', ''));

      await getHandler(path)({}, res);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Seeder completed');
    }

    expect(execMock.mock.calls.map((call) => call[0])).toEqual([
      'npm run seed',
      'npm run seed:undo',
      'npm run seed:undo:all',
    ]);
  });

  test('seeder routes return 500 when command fails', async () => {
    await importRoutes();
    const res = makeRes();
    execMock.mockImplementationOnce((command, options, callback) =>
      callback(new Error('seed failed'), '', 'seed stderr')
    );

    await getHandler('/run-seeder')({}, res);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      success: false,
      message: 'Seeder failed',
      error: 'seed failed',
      details: 'seed stderr',
    });
  });

  test('seeder routes use null details when stderr is empty', async () => {
    await importRoutes();
    const res = makeRes();
    execMock.mockImplementationOnce((command, options, callback) =>
      callback(new Error('seed failed'), '', '')
    );

    await getHandler('/undo-seeder')({}, res);

    expect(res.body.details).toBeNull();
  });
});
