import { jest } from '@jest/globals';

const ROUTES_PATH = '../../../src/routes/gbq-delta-sync.routes.js';

describe('gbq-delta-sync.routes', () => {
  let router;
  let mockTriggerDeltaSync;
  let mockSendTestEmail;
  let mockGenerateHashKey;

  beforeEach(async () => {
    jest.resetModules();
    mockTriggerDeltaSync = jest.fn();
    mockSendTestEmail = jest.fn();
    mockGenerateHashKey = jest.fn();

    jest.unstable_mockModule(
      '../../../src/modules/gbq-s3-data-sync/controllers/dataSyncTrigger.controller.js',
      () => ({
        triggerDeltaSync: mockTriggerDeltaSync,
        sendTestEmail: mockSendTestEmail,
        generateHashKey: mockGenerateHashKey,
      })
    );

    const mod = await import(ROUTES_PATH);
    router = mod.default;
  });

  test('router is defined and has a stack', () => {
    expect(router).toBeDefined();
    expect(router.stack).toBeDefined();
    expect(Array.isArray(router.stack)).toBe(true);
  });

  test('POST /trigger is registered', () => {
    const postRoute = router.stack.find(
      (layer) => layer.route?.path === '/trigger' && layer.route?.methods?.post
    );
    expect(postRoute).toBeDefined();
    expect(postRoute.route.methods.post).toBe(true);
  });

  test('POST /trigger handler is triggerDeltaSync', () => {
    const postRoute = router.stack.find(
      (layer) => layer.route?.path === '/trigger' && layer.route?.methods?.post
    );
    expect(postRoute.route.stack[0].handle).toBe(mockTriggerDeltaSync);
  });

  test('POST /trigger, POST /test-email and POST /generateHashKey routes are registered', () => {
    const routes = router.stack.filter((layer) => layer.route);
    expect(routes).toHaveLength(3);
    const paths = routes.map((r) => r.route?.path).sort();
    expect(paths).toEqual(['/generateHashKey', '/test-email', '/trigger']);
  });

  test('POST /generateHashKey handler is generateHashKey', () => {
    const postRoute = router.stack.find(
      (layer) => layer.route?.path === '/generateHashKey' && layer.route?.methods?.post
    );
    expect(postRoute).toBeDefined();
    expect(postRoute.route.stack[0].handle).toBe(mockGenerateHashKey);
  });
});
