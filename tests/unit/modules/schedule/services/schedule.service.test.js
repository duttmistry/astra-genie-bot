/**
 * Unit tests for schedule.service.js (mocked ReportSchedule and computeNextRunAt)
 */
import { jest } from '@jest/globals';

const MODELS_PATH = '../../../../../src/models/index.js';
const NEXT_RUN_PATH = '../../../../../src/modules/schedule/helper/next-run.helper.js';
const SERVICE_PATH = '../../../../../src/modules/schedule/services/schedule.service.js';

describe('schedule.service', () => {
  let ReportScheduleMock;
  let ReportScheduleJobLogMock;
  let GbqJobsControlMock;
  let computeNextRunAtMock;
  let enqueueSchedulerJobMock;
  let getSiteSettingsMock;

  const setupMocks = async (overrides = {}) => {
    jest.resetModules();
    computeNextRunAtMock = jest.fn().mockReturnValue(new Date('2025-06-01T10:00:00Z'));
    enqueueSchedulerJobMock = jest.fn().mockResolvedValue('job-xyz');
    getSiteSettingsMock = jest.fn().mockResolvedValue({ report_schedule_require_fresh_data: '0' });

    const jobLogUpdateMock = jest.fn().mockResolvedValue(undefined);
    ReportScheduleJobLogMock = {
      create: jest.fn().mockImplementation((record) => {
        const log = {
          id: 99,
          ...record,
          update: jobLogUpdateMock,
        };
        return Promise.resolve(log);
      }),
    };

    GbqJobsControlMock = {
      findOne: jest.fn().mockResolvedValue(null),
    };
    const GbqAppS3SyncLogsFindAllMock = jest.fn().mockResolvedValue([]);
    const GbqAppS3SyncLogsMock = { findAll: GbqAppS3SyncLogsFindAllMock };

    const createMock = jest.fn().mockImplementation((record) => {
      const row = {
        id: 1,
        ...record,
        get: (opts) => (opts?.plain ? { ...record, id: 1 } : row),
        update: jest.fn().mockResolvedValue(undefined),
        destroy: jest.fn().mockResolvedValue(undefined),
      };
      return Promise.resolve(row);
    });
    const findByPkMock = jest.fn();
    const findAllMock = jest.fn().mockResolvedValue([]);
    const findOneMock = jest.fn().mockResolvedValue(null);

    ReportScheduleMock = {
      create: createMock,
      findByPk: findByPkMock,
      findAll: findAllMock,
      findOne: findOneMock,
    };

    jest.unstable_mockModule(MODELS_PATH, () => ({
      default: {
        ReportSchedule: ReportScheduleMock,
        ReportScheduleJobLog: ReportScheduleJobLogMock,
        GbqJobsControl: GbqJobsControlMock,
        GbqAppS3SyncLogs: GbqAppS3SyncLogsMock,
      },
    }));
    jest.unstable_mockModule(NEXT_RUN_PATH, () => ({
      computeNextRunAt: computeNextRunAtMock,
    }));
    const createCachedExportJobMock = jest.fn().mockResolvedValue('cached-job-id');
    jest.unstable_mockModule('../../../../../src/services/export-queue.service.js', () => ({
      enqueueExportJob: enqueueSchedulerJobMock,
      createCachedExportJob: createCachedExportJobMock,
    }));
    jest.unstable_mockModule('../../../../../src/modules/reports/services/site-settings.service.js', () => ({
      getSiteSettings: getSiteSettingsMock,
    }));
    const getAdminPositionFromEmailMock = jest.fn().mockResolvedValue(null);
    const getPositionFromEmailMock = jest.fn().mockResolvedValue({ role: 'TM', position_code: 'P1' });
    jest.unstable_mockModule('../../../../../src/modules/reports/services/astra-report.service.js', () => ({
      getAdminPositionFromEmail: getAdminPositionFromEmailMock,
      getPositionFromEmail: getPositionFromEmailMock,
    }));
    const handleRequestCachingOnEnqueueMock = jest.fn().mockResolvedValue({ cacheHit: false, cachedJobId: null });
    jest.unstable_mockModule('../../../../../src/services/request-cache.service.js', () => ({
      handleRequestCachingOnEnqueue: handleRequestCachingOnEnqueueMock,
    }));

    const mod = await import(SERVICE_PATH);
    return {
      ...mod,
      enqueueSchedulerJobMock,
      getSiteSettingsMock,
      ReportScheduleJobLogMock,
      GbqJobsControlMock,
      GbqAppS3SyncLogsMock,
      GbqAppS3SyncLogsFindAllMock,
      createCachedExportJobMock,
      handleRequestCachingOnEnqueueMock,
      getAdminPositionFromEmailMock,
      getPositionFromEmailMock,
      ...overrides,
    };
  };

  describe('createSchedule', () => {
    it('creates schedule with DAILY and calls computeNextRunAt', async () => {
      const service = await setupMocks();
      const body = {
        userEmail: 'u@test.com',
        reportType: 'astra_report',
        frequency: 'DAILY',
        scheduleTime: '09:30',
      };
      const result = await service.createSchedule(body);
      expect(ReportScheduleMock.create).toHaveBeenCalledTimes(1);
      const record = ReportScheduleMock.create.mock.calls[0][0];
      expect(record.user_email).toBe('u@test.com');
      expect(record.report_type).toBe('astra_report');
      expect(record.frequency).toBe('DAILY');
      expect(record.schedule_time).toBe('09:30:00');
      expect(record.day_of_week).toBeNull();
      expect(record.day_of_month).toBeNull();
      expect(record.timezone).toBe('Asia/Kolkata');
      expect(computeNextRunAtMock).toHaveBeenCalled();
      expect(result).toMatchObject({ reportType: 'astra_report', frequency: 'DAILY' });
    });

    it('persists filters when provided', async () => {
      const service = await setupMocks();
      const body = {
        userEmail: 'u@f.com',
        reportType: 'r',
        frequency: 'DAILY',
        scheduleTime: '08:00',
        filters: { month: 'current_month', tm: ['123'] },
      };
      await service.createSchedule(body);
      const record = ReportScheduleMock.create.mock.calls[0][0];
      // filters should be stored in the record
      expect(record).toHaveProperty('filters');
      if (record.filters) {
        expect(record.filters).toEqual(body.filters);
      }
    });

    it('creates WEEKLY with dayOfWeek and timezone', async () => {
      const service = await setupMocks();
      const body = {
        userEmail: 'a@b.com',
        reportType: 'x',
        frequency: 'WEEKLY',
        scheduleTime: '10:00',
        dayOfWeek: 'MONDAY',
        timezone: 'UTC',
      };
      await service.createSchedule(body);
      const record = ReportScheduleMock.create.mock.calls[0][0];
      expect(record.day_of_week).toBe('MONDAY');
      expect(record.day_of_month).toBeNull();
      expect(record.timezone).toBe('UTC');
    });

    it('creates MONTHLY with dayOfMonth', async () => {
      const service = await setupMocks();
      const body = {
        userEmail: 'a@b.com',
        reportType: 'x',
        frequency: 'MONTHLY',
        scheduleTime: '14:00',
        dayOfMonth: 'first_working_day', // Must be a valid option key
      };
      await service.createSchedule(body);
      const record = ReportScheduleMock.create.mock.calls[0][0];
      expect(record.day_of_week).toBeNull();
      expect(record.day_of_month).toBe('first_working_day');
    });

    it('throws for WEEKLY without dayOfWeek', async () => {
      const service = await setupMocks();
      await expect(
        service.createSchedule({
          userEmail: 'u@test.com',
          reportType: 'x',
          frequency: 'WEEKLY',
          scheduleTime: '09:30',
        })
      ).rejects.toThrow(/dayOfWeek is required/);
      expect(ReportScheduleMock.create).not.toHaveBeenCalled();
    });

    it('throws for MONTHLY without dayOfMonth', async () => {
      const service = await setupMocks();
      await expect(
        service.createSchedule({
          userEmail: 'u@test.com',
          reportType: 'x',
          frequency: 'MONTHLY',
          scheduleTime: '09:30',
        })
      ).rejects.toThrow(/dayOfMonth/);
    });

    it('creates schedule with deliveryType and stores comma-separated', async () => {
      const service = await setupMocks();
      const body = {
        userEmail: 'u@delivery.com',
        reportType: 'call_report',
        frequency: 'DAILY',
        scheduleTime: '08:00',
        deliveryType: ['summary', 'entire_excel_report'],
      };
      await service.createSchedule(body);
      const record = ReportScheduleMock.create.mock.calls[0][0];
      expect(record.delivery_type).toBe('entire_excel_report,summary');
    });

    it('normalizes deliveryType using configured key order instead of default alphabetical sort', async () => {
      const service = await setupMocks();
      await service.createSchedule({
        userEmail: 'u@delivery.com',
        reportType: 'call_report',
        frequency: 'DAILY',
        scheduleTime: '08:00',
        deliveryType: [' SUMMARY ', 'entire_excel_report', 'summary', 'invalid_value'],
      });

      const record = ReportScheduleMock.create.mock.calls[0][0];
      expect(record.delivery_type).toBe('entire_excel_report,summary');
    });

    it('throws when schedule already exists for same user and report type', async () => {
      const service = await setupMocks();
      const existing = { id: 1, user_email: 'u@dup.com', report_type: 'x', deleted_at: null };
      ReportScheduleMock.findOne.mockResolvedValueOnce(existing);
      await expect(
        service.createSchedule({
          userEmail: 'u@dup.com',
          reportType: 'x',
          frequency: 'DAILY',
          scheduleTime: '09:30',
        })
      ).rejects.toMatchObject({ code: 'DUPLICATE_SCHEDULE' });
      expect(ReportScheduleMock.create).not.toHaveBeenCalled();
    });

    it('permanently deletes soft-deleted schedule before creating new one', async () => {
      const service = await setupMocks();
      const destroyMock = jest.fn().mockResolvedValue(undefined);
      const softDeleted = {
        id: 2,
        user_email: 'u@soft.com',
        report_type: 'y',
        deleted_at: new Date(),
        destroy: destroyMock,
      };
      ReportScheduleMock.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(softDeleted);
      await service.createSchedule({
        userEmail: 'u@soft.com',
        reportType: 'y',
        frequency: 'DAILY',
        scheduleTime: '09:30',
      });
      expect(destroyMock).toHaveBeenCalledWith({ force: true });
      expect(ReportScheduleMock.create).toHaveBeenCalled();
    });
  });

  describe('validateFrequencyFields', () => {
    it('does not throw when frequency/scheduleTime missing', async () => {
      const service = await setupMocks();
      expect(() => service.validateFrequencyFields({})).not.toThrow();
      expect(() => service.validateFrequencyFields({ frequency: 'DAILY' })).not.toThrow();
    });

    it('throws for WEEKLY without dayOfWeek', async () => {
      const service = await setupMocks();
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'WEEKLY',
          scheduleTime: '09:30',
        })
      ).toThrow(/dayOfWeek is required/);
    });

    it('throws for MONTHLY with dayOfMonth out of range', async () => {
      const service = await setupMocks();
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'MONTHLY',
          scheduleTime: '09:30',
          dayOfMonth: 0,
        })
      ).toThrow(/dayOfMonth/);
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'MONTHLY',
          scheduleTime: '09:30',
          dayOfMonth: 32,
        })
      ).toThrow(/dayOfMonth/);
    });

    it('throws for WEEKLY when dayOfWeek normalizes to empty array', async () => {
      const service = await setupMocks();
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'WEEKLY',
          scheduleTime: '09:30',
          dayOfWeek: 'notaday,invalid',
        })
      ).toThrow(/At least one valid dayOfWeek/);
    });

    it('throws for WEEKLY when more than max days selected', async () => {
      const service = await setupMocks();
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'WEEKLY',
          scheduleTime: '09:30',
          dayOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday'],
        })
      ).toThrow(/maximum of 3 days/);
    });

    it('throws for MONTHLY when too many options per category', async () => {
      const service = await setupMocks();
      expect(() =>
        service.validateFrequencyFields({
          frequency: 'MONTHLY',
          scheduleTime: '09:30',
          dayOfMonth: ['first_working_day', 'second_working_day'],
        })
      ).toThrow(/at most 1 option/);
    });
  });

  describe('getSchedulesByUser', () => {
    it('calls findAll with user_email and optional is_active', async () => {
      const service = await setupMocks();
      const rows = [
        {
          id: 1,
          user_email: 'u@test.com',
          report_type: 'astra_report',
          frequency: 'DAILY',
          schedule_time: '09:30:00',
          timezone: 'Asia/Kolkata',
          is_active: true,
          get: (opts) =>
            opts?.plain
              ? {
                  id: 1,
                  user_email: 'u@test.com',
                  report_type: 'astra_report',
                  frequency: 'DAILY',
                  schedule_time: '09:30:00',
                  timezone: 'Asia/Kolkata',
                  is_active: true,
                }
              : {},
        },
      ];
      ReportScheduleMock.findAll.mockResolvedValueOnce(rows);
      const result = await service.getSchedulesByUser('u@test.com');
      expect(ReportScheduleMock.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_email: 'u@test.com', deleted_at: null }),
        })
      );
      expect(Array.isArray(result)).toBe(true);
    });

    it('passes is_active filter when provided', async () => {
      const service = await setupMocks();
      await service.getSchedulesByUser('u@test.com', { is_active: false });
      expect(ReportScheduleMock.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_email: 'u@test.com', is_active: false }),
        })
      );
    });

    it('returns schedules with deliveryType parsed from delivery_type and scheduleTime from Date', async () => {
      const service = await setupMocks();
      // Use local date so scheduleTimeToHHmm(getHours, getMinutes) is deterministic
      const scheduleDate = new Date(2025, 5, 1, 14, 30);
      const plain = {
        id: 1,
        user_email: 'u@test.com',
        report_type: 'call_report',
        frequency: 'DAILY',
        schedule_time: scheduleDate,
        timezone: 'UTC',
        is_active: true,
        delivery_type: 'entire_excel_report,summary',
        day_of_week: null,
        day_of_month: null,
      };
      const row = {
        ...plain,
        get: (opts) => (opts?.plain ? plain : row),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const result = await service.getSchedulesByUser('u@test.com');
      expect(result).toHaveLength(1);
      expect(result[0].deliveryType).toEqual(['entire_excel_report', 'summary']);
      expect(result[0].scheduleTime).toBe('14:30');
    });
  });

  describe('updateSchedule', () => {
    it('returns 404 when schedule not found', async () => {
      const service = await setupMocks();
      ReportScheduleMock.findByPk.mockResolvedValueOnce(null);
      await expect(
        service.updateSchedule(1, { scheduleTime: '10:00' }, 'u@test.com')
      ).rejects.toMatchObject({ message: 'Schedule not found' });
    });

    it('returns error when schedule belongs to another user', async () => {
      const service = await setupMocks();
      const row = {
        id: 1,
        user_email: 'other@test.com',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        get: (opts) => (opts?.plain ? {} : {}),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await expect(
        service.updateSchedule(1, { scheduleTime: '10:00' }, 'u@test.com')
      ).rejects.toMatchObject({ message: /does not belong/ });
    });

    it('updates and recomputes next_run_at when time-related fields change', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 1,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T10:00:00Z'));
      await service.updateSchedule(1, { scheduleTime: '10:00' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalled();
      expect(updateFn.mock.calls[0][0]).toHaveProperty('next_run_at');
    });

    it('allows filters to be modified via update', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 2,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        filters: { month: 'jan' },
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await service.updateSchedule(2, { filters: { month: 'feb' } }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(expect.objectContaining({ filters: { month: 'feb' } }));
    });

    it('updates deliveryType via buildDeliveryTypeDbValue', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 2,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await service.updateSchedule(2, { deliveryType: ['summary'] }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(expect.objectContaining({ delivery_type: 'summary' }));
    });

    it('updates deliveryType with explicit configured ordering when values are mixed case and duplicated', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 23,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };

      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await service.updateSchedule(
        23,
        { deliveryType: ['summary', 'ENTIRE_EXCEL_REPORT', 'summary'] },
        'u@test.com'
      );

      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({ delivery_type: 'entire_excel_report,summary' })
      );
    });

    it('updates WEEKLY with dayOfWeek in bracket format', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 3,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'WEEKLY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: 'MONDAY',
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T10:00:00Z'));
      await service.updateSchedule(3, { dayOfWeek: '[monday, tuesday]' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({ day_of_week: 'MONDAY,TUESDAY' })
      );
    });

    it('updates frequency to WEEKLY with dayOfWeek', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 11,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(11, { frequency: 'WEEKLY', dayOfWeek: 'monday' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          frequency: 'WEEKLY',
          day_of_week: 'MONDAY',
          day_of_month: null,
        })
      );
    });

    it('updates frequency to DAILY and clears day_of_week and day_of_month', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 4,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'WEEKLY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: 'MONDAY',
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(4, { frequency: 'DAILY' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          frequency: 'DAILY',
          day_of_week: null,
          day_of_month: null,
        })
      );
    });

    it('updates frequency to MONTHLY with dayOfMonth', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 5,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(5, { frequency: 'MONTHLY', dayOfMonth: 'first_working_day' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          frequency: 'MONTHLY',
          day_of_week: null,
          day_of_month: 'first_working_day',
        })
      );
    });

    it('returns schedule without updating when body produces no updates', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const plain = {
        id: 6,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        is_active: true,
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
      };
      const row = {
        ...plain,
        get: (opts) => (opts?.plain ? plain : row),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      const result = await service.updateSchedule(6, {}, 'u@test.com');
      expect(updateFn).not.toHaveBeenCalled();
      expect(result).toMatchObject({ id: 6, reportType: 'x' });
    });

    it('throws when schedule has been deleted (updateSchedule)', async () => {
      const service = await setupMocks();
      const row = {
        id: 7,
        user_email: 'u@test.com',
        report_type: 'x',
        deleted_at: new Date(),
        get: (opts) => (opts?.plain ? {} : {}),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await expect(
        service.updateSchedule(7, { scheduleTime: '10:00' }, 'u@test.com')
      ).rejects.toMatchObject({ message: 'Schedule has been deleted' });
    });

    it('updates dayOfWeek when frequency unchanged (body.frequency undefined)', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 8,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'WEEKLY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: 'MONDAY',
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(8, { dayOfWeek: 'MONDAY' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({ day_of_week: 'MONDAY' })
      );
    });

    it('updates timezone only', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 9,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: null,
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(9, { timezone: 'UTC' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({ timezone: 'UTC' })
      );
    });

    it('updates dayOfMonth only when frequency unchanged (body.frequency undefined)', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 10,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'MONTHLY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        day_of_week: null,
        day_of_month: 'first_working_day',
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      computeNextRunAtMock.mockReturnValueOnce(new Date('2025-06-02T09:30:00Z'));
      await service.updateSchedule(10, { dayOfMonth: 'first_working_day' }, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({ day_of_month: 'first_working_day' })
      );
    });
  });

  describe('processDueSchedules', () => {
    it('DAILY: enqueues jobs and updates next_run_at for due entries', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      const row = {
        id: 5,
        user_email: 'u@sch.com',
        report_type: 'call_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: { month: 'jan' },
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 86400000));

      const result = await processDueSchedules();
      expect(ReportScheduleMock.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_active: true }),
        })
      );
      expect(enqueueSchedulerJobMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'u@sch.com',
          reportKey: 'call_report',
          filters: row.filters,
          isReportSchedule: true,
        }),
        expect.objectContaining({ scheduleId: row.id, reportScheduleJobLogId: 99 })
      );
      expect(row.update).toHaveBeenCalledWith(
        expect.objectContaining({
          last_run_at: expect.any(Date),
          next_run_at: expect.anything(), // may be Date or null
        })
      );
      expect(result).toEqual({ processed: 1 });
    });

    it('WEEKLY: runs only on matching day_of_week', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      // Get today's day name (0=Sunday, 1=Monday, etc.)
      const dayNames = [
        'SUNDAY',
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
      ];
      const todayName = dayNames[now.getDay()];

      const row = {
        id: 6,
        user_email: 'u@weekly.com',
        report_type: 'weekly_report',
        frequency: 'WEEKLY',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: todayName, // Today's day
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 604800000)); // +7 days

      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(row.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ processed: 1 });
    });

    it('WEEKLY: skips when not matching day_of_week', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      // Use tomorrow's day
      const dayNames = [
        'SUNDAY',
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
      ];
      const tomorrowDay = (now.getDay() + 1) % 7;
      const tomorrowName = dayNames[tomorrowDay];

      const row = {
        id: 7,
        user_email: 'u@weekly.com',
        report_type: 'weekly_report',
        frequency: 'WEEKLY',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: tomorrowName, // Tomorrow's day, not today
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);

      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(0); // Should not enqueue
      expect(row.update).toHaveBeenCalledTimes(0); // Should not update
      expect(result).toEqual({ processed: 0 });
    });

    it('skips when frequency is not DAILY/WEEKLY/MONTHLY (e.g. YEARLY)', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      const row = {
        id: 23,
        user_email: 'u@yearly.com',
        report_type: 'astra_report',
        frequency: 'YEARLY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).not.toHaveBeenCalled();
      expect(row.update).not.toHaveBeenCalled();
      expect(result).toEqual({ processed: 0 });
    });

    it('MONTHLY: runs on matching day_of_month (numeric)', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      const todayDate = now.getDate();

      const row = {
        id: 8,
        user_email: 'u@monthly.com',
        report_type: 'monthly_report',
        frequency: 'MONTHLY',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: todayDate.toString(), // Today's date as numeric
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 2592000000)); // +30 days

      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(row.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ processed: 1 });
    });

    it('MONTHLY: runs when next_run_at is due (no day-of-month skip)', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();
      const otherDay = (now.getDate() % 28) + 1;

      const row = {
        id: 9,
        user_email: 'u@monthly.com',
        report_type: 'monthly_report',
        frequency: 'MONTHLY',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: otherDay.toString(),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 2592000000));

      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(row.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ processed: 1 });
    });

    it('MONTHLY: runs on first_working_day option when due', async () => {
      const { processDueSchedules, enqueueSchedulerJobMock } = await setupMocks();
      const now = new Date();

      const row = {
        id: 10,
        user_email: 'u@month.com',
        report_type: 'monthly_report',
        frequency: 'MONTHLY',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: 'first_working_day',
        update: jest.fn().mockResolvedValue(undefined),
      };

      // MONTHLY runs whenever next_run_at is due (no day-of-month check)
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 2592000000));
      const result = await processDueSchedules();
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ processed: 1 });
    });

    it('returns zero when no schedules due', async () => {
      const { processDueSchedules } = await setupMocks();
      ReportScheduleMock.findAll.mockResolvedValueOnce([]);
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
    });

    it('calls getSiteSettings for report_schedule_require_fresh_data', async () => {
      const { processDueSchedules, getSiteSettingsMock } = await setupMocks();
      ReportScheduleMock.findAll.mockResolvedValueOnce([]);
      await processDueSchedules();
      expect(getSiteSettingsMock).toHaveBeenCalledWith([
        'report_schedule_require_fresh_data',
        'report_schedule_gbq_job_mapping',
      ]);
    });

    it('when report_schedule_require_fresh_data is 1 and no gbq_app_s3_sync_logs row today, skips schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({
          astra_report: 'ASTRA_GENIE_UAT_ASTRA_REPORT',
        }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([]);

      const now = new Date();
      const row = {
        id: 11,
        user_email: 'u@fresh.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(0);
      expect(GbqAppS3SyncLogsFindAllMock).toHaveBeenCalledTimes(1);
    });

    it('when report_schedule_require_fresh_data is 1 and single today row COMPLETED, processes schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({
          astra_report: 'ASTRA_GENIE_UAT_ASTRA_REPORT',
        }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([
        {
          process_name: 'astra_report',
          app_ended_at: new Date(),
          mv_refresh_status: 'COMPLETED',
        },
      ]);

      const now = new Date();
      const row = {
        id: 12,
        user_email: 'u@fresh.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 86400000));

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 1 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(GbqAppS3SyncLogsFindAllMock).toHaveBeenCalledTimes(1);
    });

    it('when require_fresh_data is 1 and multiple today rows all COMPLETED, processes schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({
          call_and_rcpa_report: 'CALL_RCPA_GBQ_JOB',
        }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: 'COMPLETED' },
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: 'completed' },
      ]);

      const now = new Date();
      const row = {
        id: 13,
        user_email: 'u@rcpa.com',
        report_type: 'call_and_rcpa_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 86400000));

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 1 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(1);
      expect(GbqAppS3SyncLogsFindAllMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            app_ended_at: expect.any(Object),
          }),
          order: [['app_ended_at', 'DESC']],
          raw: true,
        })
      );
    });

    it('when require_fresh_data is 1 and some today rows not COMPLETED, skips schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({
          call_and_rcpa_report: 'CALL_RCPA_GBQ_JOB',
        }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: 'COMPLETED' },
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: 'RUNNING' },
      ]);

      const now = new Date();
      const row = {
        id: 14,
        user_email: 'u@rcpa.com',
        report_type: 'call_and_rcpa_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(0);
      expect(GbqAppS3SyncLogsFindAllMock).toHaveBeenCalledTimes(1);
    });

    it('when require_fresh_data is 1 and one today row has null mv_refresh_status, skips schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({ call_and_rcpa_report: 'CALL_RCPA_GBQ_JOB' }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: 'COMPLETED' },
        { process_name: 'call_and_rcpa_report', app_ended_at: new Date(), mv_refresh_status: null },
      ]);

      const now = new Date();
      const row = {
        id: 15,
        user_email: 'u@rcpa.com',
        report_type: 'call_and_rcpa_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(0);
    });

    it('when require_fresh_data is 1 and findAll returns null, skips schedule', async () => {
      const { processDueSchedules, getSiteSettingsMock, enqueueSchedulerJobMock, GbqAppS3SyncLogsFindAllMock } =
        await setupMocks();

      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: JSON.stringify({ astra_report: 'ASTRA_JOB' }),
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce(null);

      const now = new Date();
      const row = {
        id: 16,
        user_email: 'u@test.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(enqueueSchedulerJobMock).toHaveBeenCalledTimes(0);
    });

    it('when getSiteSettings throws, assumes requireFreshData false and proceeds', async () => {
      const { processDueSchedules, getSiteSettingsMock } = await setupMocks();
      getSiteSettingsMock.mockRejectedValueOnce(new Error('DB error'));
      ReportScheduleMock.findAll.mockResolvedValueOnce([]);

      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(getSiteSettingsMock).toHaveBeenCalled();
    });

    it('when require_fresh_data is 1 and invalid report_schedule_gbq_job_mapping JSON, uses default mapping and skips when no today rows', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock } = await setupMocks();
      getSiteSettingsMock.mockResolvedValueOnce({
        report_schedule_require_fresh_data: '1',
        report_schedule_gbq_job_mapping: 'not valid json {{{',
      });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValueOnce([]);
      const now = new Date();
      const row = {
        id: 17,
        user_email: 'u@test.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
    });

    it('when cache hit with sharepoint_url, creates cached export job and does not enqueue', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock, createCachedExportJobMock, handleRequestCachingOnEnqueueMock, enqueueSchedulerJobMock } =
        await setupMocks();
      getSiteSettingsMock.mockResolvedValue({ report_schedule_require_fresh_data: '0' });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValue([]);
      handleRequestCachingOnEnqueueMock.mockResolvedValue({
        fromCache: true,
        sharepoint_url: 'https://sharepoint.example/file.xlsx',
        filename: 'report.xlsx',
      });
      const now = new Date();
      const row = {
        id: 18,
        user_email: 'u@cache.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 86400000));
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 1 });
      expect(createCachedExportJobMock).toHaveBeenCalledTimes(1);
      expect(createCachedExportJobMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'u@cache.com',
          reportKey: 'astra_report',
          isReportSchedule: true,
          sharepointUrl: 'https://sharepoint.example/file.xlsx',
          filename: 'report.xlsx',
        })
      );
      expect(enqueueSchedulerJobMock).not.toHaveBeenCalled();
    });

    it('when role resolution throws, marks job log failed and skips', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock, getPositionFromEmailMock, enqueueSchedulerJobMock, ReportScheduleJobLogMock } =
        await setupMocks();
      getSiteSettingsMock.mockResolvedValue({ report_schedule_require_fresh_data: '0' });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValue([]);
      getPositionFromEmailMock.mockRejectedValueOnce(new Error('DB connection error'));
      const now = new Date();
      const row = {
        id: 19,
        user_email: 'u@fail.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const createdLog = { id: 99, update: jest.fn().mockResolvedValue(undefined) };
      ReportScheduleJobLogMock.create.mockResolvedValueOnce(createdLog);
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(enqueueSchedulerJobMock).not.toHaveBeenCalled();
      expect(createdLog.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'failed',
          error_message: expect.stringMatching(/DB connection error|resolve user role/),
        })
      );
    });

    it('when enqueueExportJob throws, marks job log failed and logs', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock, enqueueSchedulerJobMock } =
        await setupMocks();
      getSiteSettingsMock.mockResolvedValue({ report_schedule_require_fresh_data: '0' });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValue([]);
      enqueueSchedulerJobMock.mockRejectedValueOnce(new Error('Queue full'));
      const now = new Date();
      const row = {
        id: 20,
        user_email: 'u@queue.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const createdLog = { id: 100, update: jest.fn().mockResolvedValue(undefined) };
      ReportScheduleJobLogMock.create.mockResolvedValueOnce(createdLog);
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
      expect(createdLog.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'failed',
          error_message: expect.stringMatching(/Queue full|Error enqueuing/),
        })
      );
    });

    it('when enqueueExportJob throws and jobLog.update throws, still returns without throwing', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock, enqueueSchedulerJobMock } =
        await setupMocks();
      getSiteSettingsMock.mockResolvedValue({ report_schedule_require_fresh_data: '0' });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValue([]);
      enqueueSchedulerJobMock.mockRejectedValueOnce(new Error('Queue full'));
      const now = new Date();
      const row = {
        id: 21,
        user_email: 'u@queue2.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      const createdLog = { id: 101, update: jest.fn().mockRejectedValue(new Error('DB write failed')) };
      ReportScheduleJobLogMock.create.mockResolvedValueOnce(createdLog);
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 0 });
    });

    it('when user is admin (getAdminPositionFromEmail returns role), uses admin and enqueues', async () => {
      const { processDueSchedules, getSiteSettingsMock, GbqAppS3SyncLogsFindAllMock, getAdminPositionFromEmailMock, enqueueSchedulerJobMock } =
        await setupMocks();
      getSiteSettingsMock.mockResolvedValue({ report_schedule_require_fresh_data: '0' });
      GbqAppS3SyncLogsFindAllMock.mockResolvedValue([]);
      getAdminPositionFromEmailMock.mockResolvedValueOnce({
        role: 'ADMIN',
        position_code: 'A1',
        position_name: 'Admin',
      });
      const now = new Date();
      const row = {
        id: 22,
        user_email: 'admin@test.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        filters: {},
        next_run_at: new Date(now.getTime() - 1000),
        is_active: true,
        deleted_at: null,
        day_of_week: null,
        day_of_month: null,
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findAll.mockResolvedValueOnce([row]);
      computeNextRunAtMock.mockReturnValueOnce(new Date(now.getTime() + 86400000));
      const result = await processDueSchedules();
      expect(result).toEqual({ processed: 1 });
      expect(getAdminPositionFromEmailMock).toHaveBeenCalledWith('admin@test.com');
      expect(enqueueSchedulerJobMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'admin@test.com',
          reportKey: 'astra_report',
          isReportSchedule: true,
        }),
        expect.any(Object)
      );
    });
  });

  describe('setScheduleActive', () => {
    it('returns 404 when schedule not found', async () => {
      const service = await setupMocks();
      ReportScheduleMock.findByPk.mockResolvedValueOnce(null);
      await expect(service.setScheduleActive(1, false, 'u@test.com')).rejects.toMatchObject({
        message: 'Schedule not found',
      });
    });

    it('throws for invalid id (setScheduleActive)', async () => {
      const service = await setupMocks();
      await expect(service.setScheduleActive('abc', false, 'u@test.com')).rejects.toThrow(
        /Invalid schedule id/
      );
    });

    it('throws when schedule has been deleted (setScheduleActive)', async () => {
      const service = await setupMocks();
      const row = {
        id: 1,
        user_email: 'u@test.com',
        deleted_at: new Date(),
        get: (opts) => (opts?.plain ? {} : {}),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await expect(service.setScheduleActive(1, false, 'u@test.com')).rejects.toMatchObject({
        message: 'Schedule has been deleted',
      });
    });

    it('throws when schedule belongs to another user (setScheduleActive)', async () => {
      const service = await setupMocks();
      const row = {
        id: 1,
        user_email: 'other@test.com',
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await expect(service.setScheduleActive(1, false, 'u@test.com')).rejects.toMatchObject({
        message: /does not belong/,
      });
    });

    it('updates is_active when owner matches', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const row = {
        id: 1,
        user_email: 'u@test.com',
        report_type: 'x',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        deleted_at: null,
        is_active: true,
        get: (opts) => (opts?.plain ? {} : {}),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await service.setScheduleActive(1, false, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith({ is_active: false });
    });
  });

  describe('deleteSchedule', () => {
    it('returns 404 when schedule not found', async () => {
      const service = await setupMocks();
      ReportScheduleMock.findByPk.mockResolvedValueOnce(null);
      await expect(service.deleteSchedule(1, 'u@test.com')).rejects.toMatchObject({
        message: 'Schedule not found',
      });
    });

    it('soft-deletes (updates deleted_at) when owner matches', async () => {
      const service = await setupMocks();
      const updateFn = jest.fn().mockResolvedValue(undefined);
      const plain = {
        id: 1,
        user_email: 'u@test.com',
        report_type: 'astra_report',
        frequency: 'DAILY',
        schedule_time: '09:30:00',
        timezone: 'Asia/Kolkata',
        is_active: true,
        day_of_week: null,
        day_of_month: null,
        created_at: new Date(),
        updated_at: new Date(),
        last_run_at: null,
        next_run_at: null,
      };
      const row = {
        ...plain,
        get: (opts) => (opts?.plain ? plain : row),
        update: updateFn,
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      const result = await service.deleteSchedule(1, 'u@test.com');
      expect(updateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          deleted_at: expect.any(Date),
        })
      );
      expect(result).toMatchObject({ id: 1, reportType: 'astra_report' });
    });

    it('throws for invalid id', async () => {
      const service = await setupMocks();
      await expect(service.deleteSchedule('abc', 'u@test.com')).rejects.toThrow(
        /Invalid schedule id/
      );
    });

    it('throws when schedule belongs to another user (deleteSchedule)', async () => {
      const service = await setupMocks();
      const row = {
        id: 1,
        user_email: 'other@test.com',
        get: (opts) => (opts?.plain ? {} : {}),
        update: jest.fn().mockResolvedValue(undefined),
      };
      ReportScheduleMock.findByPk.mockResolvedValueOnce(row);
      await expect(service.deleteSchedule(1, 'u@test.com')).rejects.toMatchObject({
        message: /does not belong/,
      });
    });
  });
});
