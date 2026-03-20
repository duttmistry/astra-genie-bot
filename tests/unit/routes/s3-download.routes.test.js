import { jest } from '@jest/globals';

const ROUTES_PATH = '../../../src/routes/s3-download.routes.js';

describe('s3-download.routes', () => {
  let router;
  let mockImportDailyCallDetailFromS3;
  let mockListKeys;
  let mockDownloadFile;

  beforeEach(async () => {
    jest.resetModules();
    mockImportDailyCallDetailFromS3 = jest.fn();
    mockListKeys = jest.fn();
    mockDownloadFile = jest.fn();
    const mockGetImportJobLogs = jest.fn();
    jest.unstable_mockModule(
      '../../../src/modules/s3-download/controllers/download.controller.js',
      () => ({
        importDailyCallDetail: jest.fn(), // imported by route file but not used for POST
        listKeys: mockListKeys,
        downloadFile: mockDownloadFile,
        getImportJobLogs: mockGetImportJobLogs,
      })
    );
    jest.unstable_mockModule(
      '../../../src/modules/s3-download/controllers/s3-import.controller.js',
      () => ({
        importDailyCallDetailFromS3: mockImportDailyCallDetailFromS3,
      })
    );
    const mod = await import(ROUTES_PATH);
    router = mod.default;
  });

  test('router is defined and has stack', () => {
    expect(router).toBeDefined();
    expect(router.stack).toBeDefined();
    expect(Array.isArray(router.stack)).toBe(true);
  });

  test('POST /import-daily-call-detail is registered', () => {
    const postRoute = router.stack.find(
      (layer) => layer.route?.path === '/import-daily-call-detail' && layer.route?.methods?.post
    );
    expect(postRoute).toBeDefined();
    expect(postRoute.route.methods.post).toBe(true);
    expect(postRoute.route.stack[0].handle).toBe(mockImportDailyCallDetailFromS3);
  });

  test('GET /list is registered for listKeys', () => {
    const listRoute = router.stack.find(
      (layer) => layer.route?.path === '/list' && layer.route?.methods?.get
    );
    expect(listRoute).toBeDefined();
    expect(listRoute.route.stack[0].handle).toBe(mockListKeys);
  });

  test('GET / and GET /:key are registered for downloadFile', () => {
    const getRoutes = router.stack.filter((layer) => layer.route?.methods?.get);
    const downloadRoutes = getRoutes.filter(
      (layer) => layer.route?.path === '/' || layer.route?.path === '/:key(.*)'
    );
    expect(downloadRoutes.length).toBeGreaterThanOrEqual(1);
    const hasDownload = downloadRoutes.some(
      (layer) => layer.route.stack[0].handle === mockDownloadFile
    );
    expect(hasDownload).toBe(true);
  });
});
