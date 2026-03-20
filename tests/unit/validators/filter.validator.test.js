import { jest } from '@jest/globals';

const VALIDATOR_PATH = '../../../src/validators/filter.validator.js';
const ASTRA_UTIL_PATH = '../../../src/utils/astra-report.util.js';

/**
 * Unit tests for filter.validator.js
 * Verifies Joi schemas and middleware functions for both GET and POST filters.
 */
describe('validators/filter.validator', () => {
  let errorResponseMock;
  let auditLogMock;

  const importValidator = async () => {
    jest.resetModules();

    errorResponseMock = jest.fn((res, message, status, code, reqId, req) => ({
      res,
      message,
      status,
    }));

    auditLogMock = jest.fn().mockResolvedValue(undefined);

    jest.unstable_mockModule('../../../src/utils/response.js', () => ({
      errorResponse: errorResponseMock,
    }));

    jest.unstable_mockModule('../../../src/utils/audit.service.js', () => ({
      __esModule: true,
      default: { log: auditLogMock },
    }));

    return import(VALIDATOR_PATH);
  };

  const createReq = (overrides = {}) => ({
    headers: {},
    body: {},
    query: {},
    requestId: 'req-1',
    ...overrides,
  });

  const createRes = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  describe('Joi schemas', () => {
    test('filterOptionsQuerySchema rejects missing/invalid values', async () => {
      const { filterOptionsQuerySchema } = await importValidator();

      let error;
      let value;

      ({ error } = filterOptionsQuerySchema.validate({}));
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/field_name is required/);

      ({ error } = filterOptionsQuerySchema.validate({
        field_name: 'UNKNOWN',
        search_value: 'foo',
      }));
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/field_name must be one of/);

      ({ error } = filterOptionsQuerySchema.validate({
        field_name: 'SM',
        search_value: '   ',
      }));
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/search_value cannot be empty/);

      // valid case should not produce an error
      ({ error } = filterOptionsQuerySchema.validate({
        field_name: 'sm',
        search_value: 'bar',
      }));
      expect(error).toBeUndefined();
    });

    test('filterOptionsBodySchema requires valid month and trims arrays', async () => {
      const { filterOptionsBodySchema } = await importValidator();
      const { VALID_MONTH_FILTER_KEYS } = await import(ASTRA_UTIL_PATH);

      let error;
      let value;

      ({ error } = filterOptionsBodySchema.validate({}));
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/month is required/);

      ({ error } = filterOptionsBodySchema.validate({ month: 'invalid' }));
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/month must be one of/);

      ({ error, value } = filterOptionsBodySchema.validate({
        month: VALID_MONTH_FILTER_KEYS[0],
        sm: ['  ', 5],
        cluster: ['x', ''],
      }));
      expect(error).toBeUndefined();
      expect(Array.isArray(value.sm)).toBe(true);
      expect(value.sm).toContain(5);
    });
  });

  describe('validateFilterOptions (GET middleware)', () => {
    test('populates req.filterParams when headers are valid', async () => {
      const { validateFilterOptions } = await importValidator();
      const req = createReq({ headers: { field_name: 'sm', search_value: 'abc' } });
      const res = createRes();
      const next = jest.fn();

      const middleware = validateFilterOptions();
      await middleware(req, res, next);

      expect(req.filterParams).toEqual({ field_name: 'SM', search_value: 'abc' });
      expect(next).toHaveBeenCalled();
      expect(errorResponseMock).not.toHaveBeenCalled();
    });

    test('sends errorResponse when validation fails', async () => {
      const { validateFilterOptions } = await importValidator();
      const req = createReq({ headers: { search_value: 'abc' } });
      const res = createRes();
      const next = jest.fn();

      const middleware = validateFilterOptions();
      await middleware(req, res, next);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        expect.stringContaining('field_name is required'),
        400,
        'VALIDATION_ERROR',
        'req-1',
        req
      );
      expect(auditLogMock).toHaveBeenCalledWith(
        'FILTER_VALIDATION_FAILED',
        expect.stringContaining('field_name is required')
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('validateFilterOptionsPost (POST middleware)', () => {
    test('combines headers and body, returns filterParams with trimmed bodyFilters', async () => {
      const { validateFilterOptionsPost } = await importValidator();
      const req = createReq({
        headers: { field_name: 'rsm', search_value: '' },
        body: { month: 'current_month', sm: ['s1', ' '] },
      });
      const res = createRes();
      const next = jest.fn();

      const middleware = validateFilterOptionsPost();
      await middleware(req, res, next);

      expect(req.filterParams).toEqual({
        field_name: 'RSM',
        search_value: '',
        bodyFilters: expect.objectContaining({
          month: 'current_month',
          sm: ['s1'],
        }),
      });
      expect(next).toHaveBeenCalled();
    });

    test('returns validation error when month is missing', async () => {
      const { validateFilterOptionsPost } = await importValidator();
      const req = createReq({
        headers: { field_name: 'sm' },
        body: { sm: ['s1'] },
      });
      const res = createRes();
      const next = jest.fn();

      const middleware = validateFilterOptionsPost();
      await middleware(req, res, next);

      expect(errorResponseMock).toHaveBeenCalledWith(
        res,
        expect.stringContaining('month is required'),
        400,
        'VALIDATION_ERROR',
        'req-1',
        req
      );
      expect(auditLogMock).toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });
});
