/**
 * Unit tests for routes index.js (main router mounting)
 */
import { jest } from '@jest/globals';

const INDEX_PATH = '../../../src/routes/index.js';

describe('routes index', () => {
  let router;

  beforeAll(async () => {
    const mod = await import(INDEX_PATH);
    router = mod.default;
  });

  test('router is defined and has stack', () => {
    expect(router).toBeDefined();
    expect(router.stack).toBeDefined();
    expect(Array.isArray(router.stack)).toBe(true);
  });

  test('has multiple mounted route layers (health, versioned APIs)', () => {
    expect(router.stack.length).toBeGreaterThanOrEqual(10);
  });
});
