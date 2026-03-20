/**
 * Unit tests for role-validation.routes.js
 */
import { jest } from '@jest/globals';

const ROUTES_PATH = '../../../src/routes/role-validation.routes.js';

describe('role-validation.routes', () => {
  let router;
  let mockIsUserInGbqPCHierarchy;

  beforeEach(async () => {
    jest.resetModules();
    mockIsUserInGbqPCHierarchy = jest.fn((req, res) => res.status(200).json({ ok: true }));
    jest.unstable_mockModule('../../../src/modules/role-validation/controllers/read.controller.js', () => ({
      IsUserInGbqPCHierarchy: mockIsUserInGbqPCHierarchy,
    }));
    const mod = await import(ROUTES_PATH);
    router = mod.default;
  });

  test('router is defined and GET / is registered', () => {
    expect(router).toBeDefined();
    const getLayer = router.stack.find(
      (layer) => layer.route?.path === '/' && layer.route?.methods?.get
    );
    expect(getLayer).toBeDefined();
    expect(getLayer.route.stack[0].handle).toBe(mockIsUserInGbqPCHierarchy);
  });

  test('GET / invokes IsUserInGbqPCHierarchy when route is hit', async () => {
    const req = { method: 'GET', url: '/', headers: {} };
    let resolveRequest;
    const resObj = {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        if (resolveRequest) resolveRequest();
      },
    };
    const p = new Promise((r) => { resolveRequest = r; });
    router.handle(req, resObj, () => {});
    await p;
    expect(mockIsUserInGbqPCHierarchy).toHaveBeenCalledTimes(1);
    expect(mockIsUserInGbqPCHierarchy).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/', headers: {} }),
      expect.objectContaining({ statusCode: 200, body: { ok: true } }),
      expect.any(Function)
    );
    expect(resObj.statusCode).toBe(200);
  });
});
