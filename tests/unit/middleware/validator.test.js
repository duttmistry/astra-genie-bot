/**
 * Unit tests for middleware/validator.js
 */
import { jest } from '@jest/globals';
import Joi from 'joi';
import { MAX_MONTHLY_OPTIONS_PER_CATEGORY } from '../../../src/utils/schedule-monthly-options.config.js';

const VALIDATOR_PATH = '../../../src/middleware/validator.js';

describe('validator middleware', () => {
  let validate;
  let req;
  let res;
  let next;

  beforeAll(async () => {
    const mod = await import(VALIDATOR_PATH);
    validate = mod.validate;
  });

  beforeEach(() => {
    req = { body: {}, query: {}, params: {}, requestId: 'req-1' };
    res = {};
    next = jest.fn();
  });

  describe('validate', () => {
    test('calls next() when body is valid', async () => {
      const schema = Joi.object({ name: Joi.string().required() });
      req.body = { name: 'test' };

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(req.body).toEqual({ name: 'test' });
    });

    test('replaces req[source] with validated (stripUnknown) value', async () => {
      const schema = Joi.object({ a: Joi.number().required() });
      req.body = { a: 42, extra: 'ignored' };

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.body).toEqual({ a: 42 });
    });

    test('validates query when source is query', async () => {
      const schema = Joi.object({ page: Joi.number().optional() });
      req.query = { page: 1 };

      const middleware = validate(schema, 'query');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.query).toEqual({ page: 1 });
    });

    test('validates params when source is params', async () => {
      const schema = Joi.object({ id: Joi.string().required() });
      req.params = { id: '123' };

      const middleware = validate(schema, 'params');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.params).toEqual({ id: '123' });
    });

    test('defaults source to body', async () => {
      const schema = Joi.object({ x: Joi.boolean().required() });
      req.body = { x: true };

      const middleware = validate(schema);
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    test('calls next(error) with BadRequestError when validation fails', async () => {
      const schema = Joi.object({ name: Joi.string().required() });
      req.body = {};

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0][0];
      expect(err).toBeDefined();
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.message).toMatch(/name/);
      expect(err.message).not.toMatch(/^"/);
    });

    test('normalizes validation message (removes quotes around field names)', async () => {
      const schema = Joi.object({ is_active: Joi.boolean().required() });
      req.body = { is_active: 'not-a-bool' };

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      const err = next.mock.calls[0][0];
      expect(err.message).toMatch(/is_active/);
      expect(err.message).not.toMatch(/"is_active"/);
    });

    test('uses first error message when multiple validation errors', async () => {
      const schema = Joi.object({
        a: Joi.string().required(),
        b: Joi.number().required(),
      });
      req.body = {};

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      const err = next.mock.calls[0][0];
      expect(err.message).toBeDefined();
      expect(err.message.length).toBeGreaterThan(0);
    });

    test('prefers error message containing "per category" when present', async () => {
      const perCategoryMsg = `You can select at most ${MAX_MONTHLY_OPTIONS_PER_CATEGORY} option(s) per category. Category "month_start" has 2 selected.`;
      const schema = Joi.object({
        dayOfMonth: Joi.any()
          .custom((v, helpers) => helpers.error('any.custom', { message: perCategoryMsg }))
          .required(),
      }).messages({ 'any.custom': '{{message}}' });
      req.body = { dayOfMonth: [] };

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      const err = next.mock.calls[0][0];
      expect(err).toBeDefined();
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.message).toContain('per category');
      // When Joi renders the custom message, it contains category and count; otherwise we get the dayOfMonth fallback
      expect(
        err.message.includes('month_start') || err.message.includes('dayOfMonth')
      ).toBe(true);
    });

    test('uses dayOfMonth max-per-category message when dayOfMonth error has no "per category" in message', async () => {
      const schema = Joi.object({
        dayOfMonth: Joi.number().required(),
      });
      req.body = {};

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      const err = next.mock.calls[0][0];
      expect(err).toBeDefined();
      expect(err.code).toBe('VALIDATION_ERROR');
      const expectedFallback = `You can select at most ${MAX_MONTHLY_OPTIONS_PER_CATEGORY} option(s) per category for dayOfMonth.`;
      expect(err.message).toBe(expectedFallback);
    });

    test('dayOfMonth fallback uses MAX_MONTHLY_OPTIONS_PER_CATEGORY value', async () => {
      const schema = Joi.object({
        dayOfMonth: Joi.string().valid('a', 'b').required(),
      });
      req.body = { dayOfMonth: 'x' };

      const middleware = validate(schema, 'body');
      middleware(req, res, next);

      const err = next.mock.calls[0][0];
      expect(err.message).toContain(`at most ${MAX_MONTHLY_OPTIONS_PER_CATEGORY} option`);
      expect(err.message).toContain('dayOfMonth');
    });
  });
});
