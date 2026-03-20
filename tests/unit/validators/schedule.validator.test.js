/**
 * Unit tests for schedule.validator.js
 */
import { jest } from '@jest/globals';
import {
  createScheduleSchema,
  updateScheduleSchema,
  disableScheduleSchema,
  getSchedulesHeaderSchema,
  scheduleHeaderSchema,
  scheduleHeaderWithIdSchema,
  validateScheduleHeaders,
  DAY_OF_WEEK_KEYS,
  DAY_OF_MONTH_OPTION_KEYS,
  VALID_MONTH_FILTERS,
  VALID_ARRAY_FILTER_KEYS,
  DELIVERY_TYPE_KEYS,
} from '../../../src/validators/schedule.validator.js';

const baseCreateBody = {
  reportType: 'astra_report',
  frequency: 'DAILY',
  scheduleTime: '09:30',
  deliveryType: ['summary'],
  filters: { month: 'all' },
};

describe('schedule.validator', () => {
  describe('exported constants', () => {
    it('DAY_OF_WEEK_KEYS contains seven lowercase weekday keys', () => {
      expect(DAY_OF_WEEK_KEYS).toHaveLength(7);
      expect(DAY_OF_WEEK_KEYS).toContain('monday');
      expect(DAY_OF_WEEK_KEYS).toContain('sunday');
    });

    it('DAY_OF_MONTH_OPTION_KEYS is a non-empty array', () => {
      expect(Array.isArray(DAY_OF_MONTH_OPTION_KEYS)).toBe(true);
      expect(DAY_OF_MONTH_OPTION_KEYS.length).toBeGreaterThan(0);
      expect(DAY_OF_MONTH_OPTION_KEYS).toContain('first_working_day');
    });

    it('VALID_MONTH_FILTERS contains expected month filter values', () => {
      expect(VALID_MONTH_FILTERS).toContain('all');
      expect(VALID_MONTH_FILTERS).toContain('current_month');
      expect(VALID_MONTH_FILTERS).toContain('last_quarter');
    });

    it('VALID_ARRAY_FILTER_KEYS contains sm, rsm, tm, cluster, division', () => {
      expect(VALID_ARRAY_FILTER_KEYS).toContain('sm');
      expect(VALID_ARRAY_FILTER_KEYS).toContain('rsm');
      expect(VALID_ARRAY_FILTER_KEYS).toContain('tm');
      expect(VALID_ARRAY_FILTER_KEYS).toContain('cluster');
      expect(VALID_ARRAY_FILTER_KEYS).toContain('division');
    });

    it('DELIVERY_TYPE_KEYS contains entire_excel_report and summary', () => {
      expect(DELIVERY_TYPE_KEYS).toEqual(['entire_excel_report', 'summary']);
    });
  });

  describe('createScheduleSchema', () => {
    it('accepts DAILY with reportType, frequency, scheduleTime (any case)', () => {
      const valid = [
        { ...baseCreateBody },
        { ...baseCreateBody, frequency: 'daily' },
        {
          reportType: 'x',
          frequency: 'Monthly',
          scheduleTime: '00:00',
          dayOfMonth: 'first_working_day',
          deliveryType: ['entire_excel_report'],
          filters: { month: 'all' },
        },
      ];
      const result0 = createScheduleSchema.validate(valid[0]);
      const result1 = createScheduleSchema.validate(valid[1]);
      expect(result0.error).toBeUndefined();
      expect(result0.value.frequency).toBe('DAILY');
      expect(result1.error).toBeUndefined();
      expect(result1.value.frequency).toBe('DAILY');
    });

    it('accepts WEEKLY with dayOfWeek (any case)', () => {
      const body = {
        reportType: 'astra_report',
        frequency: 'weekly',
        scheduleTime: '09:30',
        dayOfWeek: 'monday',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { value, error } = createScheduleSchema.validate(body);
      expect(error).toBeUndefined();
      expect(value.frequency).toBe('WEEKLY');
      expect(value.dayOfWeek).toEqual(['monday']);
    });

    it('accepts MONTHLY with dayOfMonth (single option_key or array)', () => {
      const body = {
        reportType: 'astra_report',
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        dayOfMonth: 'first_working_day',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { value, error } = createScheduleSchema.validate(body);
      expect(error).toBeUndefined();
      expect(value.dayOfMonth).toEqual(['first_working_day']);
      const bodyArray = { ...body, dayOfMonth: ['first_working_day', 'early_bird'] };
      const { value: valueArr, error: errArr } = createScheduleSchema.validate(bodyArray);
      expect(errArr).toBeUndefined();
      expect(valueArr.dayOfMonth).toEqual(['first_working_day', 'early_bird']);
    });

    it('rejects DAILY when dayOfWeek is sent', () => {
      const body = {
        reportType: 'x',
        frequency: 'DAILY',
        scheduleTime: '09:30',
        dayOfWeek: 'MONDAY',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.message).toMatch(/dayOfWeek|DAILY|forbidden/i);
    });

    it('rejects DAILY when dayOfMonth is sent', () => {
      const body = {
        reportType: 'x',
        frequency: 'DAILY',
        scheduleTime: '09:30',
        dayOfMonth: 15,
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
    });

    it('rejects WEEKLY without dayOfWeek', () => {
      const body = {
        reportType: 'x',
        frequency: 'WEEKLY',
        scheduleTime: '09:30',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.message).toMatch(/dayOfWeek|required/i);
    });

    it('rejects MONTHLY without dayOfMonth', () => {
      const body = {
        reportType: 'x',
        frequency: 'MONTHLY',
        scheduleTime: '09:30',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.message).toMatch(/dayOfMonth|required/i);
    });

    it('rejects invalid scheduleTime format', () => {
      const { error } = createScheduleSchema.validate({
        reportType: 'x',
        frequency: 'DAILY',
        scheduleTime: '25:00',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      });
      expect(error).toBeDefined();
    });

    it('accepts optional timezone', () => {
      const { value, error } = createScheduleSchema.validate({
        ...baseCreateBody,
        timezone: 'Asia/Kolkata',
      });
      expect(error).toBeUndefined();
      expect(value.timezone).toBe('Asia/Kolkata');
    });

    it('rejects invalid frequency', () => {
      const { error } = createScheduleSchema.validate({
        ...baseCreateBody,
        frequency: 'YEARLY',
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/frequency|one of/i);
    });

    it('rejects missing reportType', () => {
      const { error } = createScheduleSchema.validate({
        frequency: 'DAILY',
        scheduleTime: '09:30',
        deliveryType: ['summary'],
        filters: { month: 'all' },
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/reportType|required/i);
    });

    it('rejects missing deliveryType', () => {
      const { error } = createScheduleSchema.validate({
        reportType: 'x',
        frequency: 'DAILY',
        scheduleTime: '09:30',
        filters: { month: 'all' },
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/deliveryType|required|one or more/i);
    });

    it('accepts deliveryType as single string (coerced to array) and both valid keys', () => {
      const { value: v1 } = createScheduleSchema.validate({
        ...baseCreateBody,
        deliveryType: 'summary',
      });
      expect(v1.deliveryType).toEqual(['summary']);
      const { value: v2 } = createScheduleSchema.validate({
        ...baseCreateBody,
        deliveryType: ['entire_excel_report', 'summary'],
      });
      expect(v2.deliveryType).toEqual(['entire_excel_report', 'summary']);
    });

    it('rejects invalid deliveryType value', () => {
      const { error } = createScheduleSchema.validate({
        ...baseCreateBody,
        deliveryType: ['email'],
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/deliveryType|one or more/i);
    });

    it('rejects empty deliveryType array', () => {
      const { error } = createScheduleSchema.validate({
        ...baseCreateBody,
        deliveryType: [],
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/deliveryType|at least one|one or more/i);
    });

    it('rejects missing filters', () => {
      const { error } = createScheduleSchema.validate({
        reportType: 'x',
        frequency: 'DAILY',
        scheduleTime: '09:30',
        deliveryType: ['summary'],
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/filters|required/i);
    });

    it('rejects invalid filters.month', () => {
      const { error } = createScheduleSchema.validate({
        ...baseCreateBody,
        filters: { month: 'invalid_month' },
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/filters\.month|one of/i);
    });

    it('rejects unknown keys (unknown(false))', () => {
      const { error } = createScheduleSchema.validate({
        ...baseCreateBody,
        unknownKey: 'x',
      });
      expect(error).toBeDefined();
    });

    it('accepts WEEKLY with multiple dayOfWeek values', () => {
      const body = {
        ...baseCreateBody,
        frequency: 'WEEKLY',
        dayOfWeek: ['monday', 'wednesday', 'friday'],
        deliveryType: ['summary'],
      };
      const { value, error } = createScheduleSchema.validate(body);
      expect(error).toBeUndefined();
      expect(value.dayOfWeek).toEqual(['monday', 'wednesday', 'friday']);
    });

    it('rejects invalid dayOfWeek value for WEEKLY', () => {
      const body = {
        ...baseCreateBody,
        frequency: 'WEEKLY',
        dayOfWeek: ['notaday'],
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.message).toMatch(/dayOfWeek|one or more/i);
    });

    it('rejects invalid dayOfMonth value for MONTHLY', () => {
      const body = {
        ...baseCreateBody,
        frequency: 'MONTHLY',
        dayOfMonth: 'invalid_option',
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.message).toMatch(/dayOfMonth|one or more/i);
    });

    it('rejects MONTHLY when dayOfMonth exceeds per-category limit (custom validator)', () => {
      const body = {
        ...baseCreateBody,
        frequency: 'MONTHLY',
        dayOfMonth: ['first_working_day', 'second_working_day'],
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeDefined();
      expect(error.details).toHaveLength(1);
      expect(error.details[0].type).toBe('any.custom');
    });

    it('accepts filters with all array filter keys as empty arrays', () => {
      const body = {
        ...baseCreateBody,
        filters: {
          month: 'current_month',
          sm: [],
          rsm: [],
          asm: [],
          tm: [],
          cluster: [],
          division: [],
          vh: [],
          dh: [],
          nsm: [],
        },
      };
      const { error } = createScheduleSchema.validate(body);
      expect(error).toBeUndefined();
    });
  });

  describe('updateScheduleSchema', () => {
    it('accepts at least one field and normalizes frequency/dayOfWeek to uppercase', () => {
      const { value, error } = updateScheduleSchema.validate({
        frequency: 'weekly',
        scheduleTime: '10:00',
        dayOfWeek: 'tuesday',
      });
      expect(error).toBeUndefined();
      expect(value.frequency).toBe('WEEKLY');
      expect(value.dayOfWeek).toEqual(['tuesday']);
    });

    it('rejects empty object', () => {
      const { error } = updateScheduleSchema.validate({});
      expect(error).toBeDefined();
      expect(error.message).toMatch(/At least one field/i);
    });

    it('accepts single field update', () => {
      const { error } = updateScheduleSchema.validate({ is_active: false });
      expect(error).toBeUndefined();
    });

    it('accepts update with filters object and valid month', () => {
      const { value, error } = updateScheduleSchema.validate({
        filters: { month: 'last_month', sm: [], rsm: [], tm: [] },
      });
      expect(error).toBeUndefined();
      expect(value.filters.month).toBe('last_month');
    });

    it('rejects update with invalid frequency', () => {
      const { error } = updateScheduleSchema.validate({ frequency: 'YEARLY' });
      expect(error).toBeDefined();
    });

    it('rejects update with invalid scheduleTime format', () => {
      const { error } = updateScheduleSchema.validate({ scheduleTime: '99:99' });
      expect(error).toBeDefined();
    });

    it('accepts update with reportRank and deliveryType', () => {
      const { value, error } = updateScheduleSchema.validate({
        reportRank: 1,
        deliveryType: ['summary'],
      });
      expect(error).toBeUndefined();
      expect(value.reportRank).toBe(1);
      expect(value.deliveryType).toEqual(['summary']);
    });

    it('rejects update with invalid deliveryType', () => {
      const { error } = updateScheduleSchema.validate({
        deliveryType: ['email'],
      });
      expect(error).toBeDefined();
      expect(error.message).toMatch(/deliveryType|one or more/i);
    });

    it('accepts update with valid dayOfMonth (custom validator passes)', () => {
      const { value, error } = updateScheduleSchema.validate({
        dayOfMonth: ['first_working_day'],
      });
      expect(error).toBeUndefined();
      expect(value.dayOfMonth).toEqual(['first_working_day']);
    });

    it('rejects update when dayOfMonth exceeds per-category limit (custom validator)', () => {
      const { error } = updateScheduleSchema.validate({
        dayOfMonth: ['first_working_day', 'second_working_day'],
      });
      expect(error).toBeDefined();
      expect(error.details).toHaveLength(1);
      expect(error.details[0].type).toBe('any.custom');
    });

    it('accepts update with dayOfMonth null (custom validator early return)', () => {
      const { value, error } = updateScheduleSchema.validate({ dayOfMonth: null });
      expect(error).toBeUndefined();
      expect(value.dayOfMonth).toBeNull();
    });
  });

  describe('disableScheduleSchema', () => {
    it('accepts is_active true or false', () => {
      expect(disableScheduleSchema.validate({ is_active: true }).error).toBeUndefined();
      expect(disableScheduleSchema.validate({ is_active: false }).error).toBeUndefined();
    });

    it('rejects missing is_active', () => {
      const { error } = disableScheduleSchema.validate({});
      expect(error).toBeDefined();
      expect(error.message).toMatch(/is_active|required/i);
    });

    it('rejects non-boolean is_active', () => {
      const { error } = disableScheduleSchema.validate({ is_active: 1 });
      expect(error).toBeDefined();
    });
  });

  describe('getSchedulesHeaderSchema', () => {
    it('requires user_email and accepts optional is_active', () => {
      const { value, error } = getSchedulesHeaderSchema.validate({
        user_email: 'u@example.com',
      });
      expect(error).toBeUndefined();
      expect(value.user_email).toBe('u@example.com');
      const { value: v2 } = getSchedulesHeaderSchema.validate({
        user_email: 'u@example.com',
        is_active: 'true',
      });
      expect(v2.is_active).toBe('true');
    });

    it('accepts is_active string false', () => {
      const { value } = getSchedulesHeaderSchema.validate({
        user_email: 'u@example.com',
        is_active: 'false',
      });
      expect(value.is_active).toBe('false');
    });

    it('rejects invalid email', () => {
      const { error } = getSchedulesHeaderSchema.validate({ user_email: 'not-email' });
      expect(error).toBeDefined();
    });

    it('rejects is_active other than true or false string', () => {
      const { error } = getSchedulesHeaderSchema.validate({
        user_email: 'u@example.com',
        is_active: 'yes',
      });
      expect(error).toBeDefined();
    });
  });

  describe('scheduleHeaderSchema', () => {
    it('requires user_email', () => {
      const { error } = scheduleHeaderSchema.validate({});
      expect(error).toBeDefined();
      const { value } = scheduleHeaderSchema.validate({ user_email: 'a@b.com' });
      expect(value.user_email).toBe('a@b.com');
    });

    it('allows unknown keys (unknown(true))', () => {
      const { value, error } = scheduleHeaderSchema.validate({
        user_email: 'a@b.com',
        extra_header: 'allowed',
      });
      expect(error).toBeUndefined();
      expect(value.user_email).toBe('a@b.com');
    });

    it('rejects empty user_email', () => {
      const { error } = scheduleHeaderSchema.validate({ user_email: '' });
      expect(error).toBeDefined();
    });
  });

  describe('scheduleHeaderWithIdSchema', () => {
    it('requires user_email and schedule_id', () => {
      const { error: e1 } = scheduleHeaderWithIdSchema.validate({ user_email: 'a@b.com' });
      expect(e1).toBeDefined();
      const { error: e2 } = scheduleHeaderWithIdSchema.validate({ schedule_id: '123' });
      expect(e2).toBeDefined();
      const { value } = scheduleHeaderWithIdSchema.validate({
        user_email: 'a@b.com',
        schedule_id: '123',
      });
      expect(value.schedule_id).toBe('123');
    });

    it('rejects non-numeric schedule_id', () => {
      const { error } = scheduleHeaderWithIdSchema.validate({
        user_email: 'a@b.com',
        schedule_id: 'abc',
      });
      expect(error).toBeDefined();
    });

    it('rejects empty schedule_id', () => {
      const { error } = scheduleHeaderWithIdSchema.validate({
        user_email: 'a@b.com',
        schedule_id: '',
      });
      expect(error).toBeDefined();
    });
  });

  describe('validateScheduleHeaders', () => {
    it('calls next() when headers valid', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = {
        headers: { user_email: 'u@test.com' },
        requestId: 'req-1',
      };
      const mw = validateScheduleHeaders(getSchedulesHeaderSchema);
      mw(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('returns 400 when user_email missing', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = { headers: {}, requestId: 'req-1' };
      const mw = validateScheduleHeaders(getSchedulesHeaderSchema);
      mw(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
      );
    });

    it('normalizes user-email to user_email and passes validation', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = {
        headers: { 'user-email': 'u@test.com' },
        requestId: 'req-1',
      };
      const mw = validateScheduleHeaders(getSchedulesHeaderSchema);
      mw(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.headers.user_email).toBe('u@test.com');
    });

    it('normalizes schedule-id to schedule_id for scheduleHeaderWithIdSchema', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = {
        headers: { 'user-email': 'u@test.com', 'schedule-id': '42' },
        requestId: 'req-1',
      };
      const mw = validateScheduleHeaders(scheduleHeaderWithIdSchema);
      mw(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.headers.schedule_id).toBe('42');
    });

    it('returns 400 when schedule_id missing for scheduleHeaderWithIdSchema', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = {
        headers: { user_email: 'u@test.com' },
        requestId: 'req-1',
      };
      const mw = validateScheduleHeaders(scheduleHeaderWithIdSchema);
      mw(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('normalizes is-active to is_active when present', () => {
      const next = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const req = {
        headers: { 'user-email': 'u@test.com', 'is-active': 'true' },
        requestId: 'req-1',
      };
      const mw = validateScheduleHeaders(getSchedulesHeaderSchema);
      mw(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.headers.is_active).toBe('true');
    });
  });
});
