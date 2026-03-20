/**
 * Unit tests for src/utils/logger.js
 * Winston logger: console + file transports, level from env.LOG_LEVEL
 */
import { describe, expect, test } from '@jest/globals';

describe('logger', () => {
  test('default export is an object', async () => {
    const logger = await import('../../../src/utils/logger.js');
    expect(logger.default).toBeDefined();
    expect(typeof logger.default).toBe('object');
  });

  test('has standard log methods', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.debug).toBe('function');
  });

  test('info() accepts message and does not throw', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(() => logger.info('test info message')).not.toThrow();
  });

  test('warn() accepts message and does not throw', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(() => logger.warn('test warn message')).not.toThrow();
  });

  test('error() accepts message and does not throw', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(() => logger.error('test error message')).not.toThrow();
  });

  test('debug() accepts message and does not throw', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(() => logger.debug('test debug message')).not.toThrow();
  });

  test('log methods accept meta object', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(() =>
      logger.info('message with meta', { key: 'value', count: 1 })
    ).not.toThrow();
    expect(() =>
      logger.error('error with meta', { err: new Error('test') })
    ).not.toThrow();
  });

  test('logger has level set', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(logger.level).toBeDefined();
    expect(['error', 'warn', 'info', 'debug']).toContain(logger.level);
  });

  test('logger has transports array', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(Array.isArray(logger.transports)).toBe(true);
    expect(logger.transports.length).toBeGreaterThanOrEqual(1);
  });

  test('defaultMeta includes service name', async () => {
    const { default: logger } = await import('../../../src/utils/logger.js');
    expect(logger.defaultMeta).toBeDefined();
    expect(logger.defaultMeta.service).toBeDefined();
    expect(typeof logger.defaultMeta.service).toBe('string');
  });
});
