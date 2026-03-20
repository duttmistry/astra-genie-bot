/**
 * Unit tests for middleware/multer.middleware.js
 */
import { jest } from '@jest/globals';

const MULTER_PATH = '../../../src/middleware/multer.middleware.js';

describe('multer.middleware', () => {
  test('exports upload multer instance with single, array, fields', async () => {
    const { upload } = await import(MULTER_PATH);

    expect(upload).toBeDefined();
    expect(typeof upload.single).toBe('function');
    expect(typeof upload.array).toBe('function');
    expect(typeof upload.fields).toBe('function');
  });
});
