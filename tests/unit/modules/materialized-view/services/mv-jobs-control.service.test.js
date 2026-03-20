import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-jobs-control.service.js';

describe('mv-jobs-control.service', () => {
  let findOneMock;
  let updateMock;
  let createMock;
  let jobUpdateMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let loggerWarnMock;
  const Op = { ne: Symbol('Op.ne') };

  const importService = async () => {
    jest.resetModules();

    findOneMock = jest.fn();
    updateMock = jest.fn();
    createMock = jest.fn();
    jobUpdateMock = jest.fn();
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    loggerWarnMock = jest.fn();

    const mockJob = (overrides = {}) => ({
      report_key: 'astra_report',
      status: 'SCHEDULED',
      schedule_expression: '0 0 * * *',
      update: jobUpdateMock.mockResolvedValue(undefined),
      ...overrides,
    });

    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        error: loggerErrorMock,
        warn: loggerWarnMock,
      },
    }));

    jest.unstable_mockModule('../../../../../src/models/index.js', () => ({
      default: {
        MvJobsControl: {
          findOne: findOneMock,
          update: updateMock,
          create: createMock,
        },
        Sequelize: { Op },
      },
    }));

    const mod = await import(SERVICE_PATH);
    return { mod, mockJob };
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getOrCreateJob', () => {
    test('returns existing job and updates schedule_expression when different', async () => {
      const { mod } = await importService();
      const job = {
        report_key: 'astra_report',
        schedule_expression: '0 0 * * *',
        update: jobUpdateMock.mockResolvedValue(undefined),
      };
      findOneMock.mockResolvedValue(job);

      const result = await mod.getOrCreateJob({
        reportKey: 'astra_report',
        cronName: 'refresh-astra-report-mv',
        scheduleExpression: '0 6 * * *',
      });

      expect(result).toBe(job);
      expect(findOneMock).toHaveBeenCalledWith({ where: { report_key: 'astra_report' } });
      expect(jobUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          schedule_expression: '0 6 * * *',
        })
      );
    });

    test('returns existing job without update when schedule_expression matches', async () => {
      const { mod } = await importService();
      const job = {
        report_key: 'astra_report',
        schedule_expression: '0 0 * * *',
        update: jobUpdateMock.mockResolvedValue(undefined),
      };
      findOneMock.mockResolvedValue(job);

      const result = await mod.getOrCreateJob({
        reportKey: 'astra_report',
        cronName: 'refresh-astra-report-mv',
        scheduleExpression: '0 0 * * *',
      });

      expect(result).toBe(job);
      expect(jobUpdateMock).not.toHaveBeenCalled();
    });

    test('creates new job when not found', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue(null);
      const created = { report_key: 'astra_report', status: 'SCHEDULED' };
      createMock.mockResolvedValue(created);

      const result = await mod.getOrCreateJob({
        reportKey: 'astra_report',
        cronName: 'refresh-astra-report-mv',
        scheduleExpression: '0 0 * * *',
      });

      expect(result).toEqual(created);
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          report_key: 'astra_report',
          cron_name: 'refresh-astra-report-mv',
          schedule_expression: '0 0 * * *',
          status: 'SCHEDULED',
          is_active: true,
        })
      );
    });

    test('returns null and logs on error', async () => {
      const { mod } = await importService();
      findOneMock.mockRejectedValue(new Error('DB error'));

      const result = await mod.getOrCreateJob({
        reportKey: 'astra_report',
        cronName: 'refresh-astra-report-mv',
        scheduleExpression: '0 0 * * *',
      });

      expect(result).toBeNull();
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'getOrCreateJob failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('tryAcquireRun', () => {
    test('returns false when job not found', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue(null);

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report', triggerType: 'api' });

      expect(result).toBe(false);
      expect(updateMock).not.toHaveBeenCalled();
    });

    test('returns false when status is RUNNING (excludes RUNNING)', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue({ report_key: 'astra_report', status: 'RUNNING' });

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report', triggerType: 'cron' });

      expect(result).toBe(false);
      expect(updateMock).not.toHaveBeenCalled();
      // Service returns early when RUNNING, so it does not call logger.warn (warn is only when update affects 0 rows)
    });

    test('returns true and sets RUNNING when status is SCHEDULED', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue({ report_key: 'astra_report', status: 'SCHEDULED' });
      updateMock.mockResolvedValue([1]);

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report', triggerType: 'cron' });

      expect(result).toBe(true);
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'RUNNING',
          last_trigger_type: 'cron',
          error_message: null,
        }),
        {
          where: {
            report_key: 'astra_report',
            status: { [Op.ne]: 'RUNNING' },
          },
        }
      );
      expect(loggerInfoMock).toHaveBeenCalledWith('MvJobsControl: run acquired', {
        reportKey: 'astra_report',
        triggerType: 'cron',
      });
    });

    test('returns true when status is COMPLETED or FAILED (non-RUNNING can acquire)', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue({ report_key: 'astra_report', status: 'COMPLETED' });
      updateMock.mockResolvedValue([1]);

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report', triggerType: 'api' });

      expect(result).toBe(true);
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'RUNNING', last_trigger_type: 'api' }),
        expect.objectContaining({
          where: {
            report_key: 'astra_report',
            status: { [Op.ne]: 'RUNNING' },
          },
        })
      );
    });

    test('returns false when update affects 0 rows (race)', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue({ report_key: 'astra_report', status: 'SCHEDULED' });
      updateMock.mockResolvedValue([0]);

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report', triggerType: 'cron' });

      expect(result).toBe(false);
      expect(loggerWarnMock).toHaveBeenCalledWith(
        'MvJobsControl: run not acquired (already RUNNING)',
        { reportKey: 'astra_report' }
      );
    });

    test('returns false and logs on error', async () => {
      const { mod } = await importService();
      findOneMock.mockRejectedValue(new Error('DB error'));

      const result = await mod.tryAcquireRun({ reportKey: 'astra_report' });

      expect(result).toBe(false);
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'tryAcquireRun failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('setCompleted', () => {
    test('updates only when status is RUNNING (RUNNING → COMPLETED)', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([1]);

      await mod.setCompleted({ reportKey: 'astra_report', executionDurationMs: 5000 });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'COMPLETED',
          last_success_at: expect.any(Date),
          execution_duration_ms: 5000,
          error_message: null,
        }),
        {
          where: {
            report_key: 'astra_report',
            status: 'RUNNING',
          },
        }
      );
      expect(loggerInfoMock).toHaveBeenCalledWith('MvJobsControl: set completed', {
        reportKey: 'astra_report',
        executionDurationMs: 5000,
      });
    });

    test('calls update with null executionDurationMs when not passed', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([1]);

      await mod.setCompleted({ reportKey: 'sample_and_promo' });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'COMPLETED',
          execution_duration_ms: null,
        }),
        {
          where: {
            report_key: 'sample_and_promo',
            status: 'RUNNING',
          },
        }
      );
    });

    test('logs error when update throws', async () => {
      const { mod } = await importService();
      updateMock.mockRejectedValue(new Error('DB error'));

      await mod.setCompleted({ reportKey: 'astra_report' });

      expect(loggerErrorMock).toHaveBeenCalledWith(
        'setCompleted failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('setFailed', () => {
    test('updates only when status is RUNNING (RUNNING → FAILED) and returns 1', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([1]);

      const rows = await mod.setFailed({
        reportKey: 'astra_report',
        errorMessage: 'Refresh failed',
        executionDurationMs: 1000,
      });

      expect(rows).toBe(1);
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'FAILED',
          error_message: 'Refresh failed',
          execution_duration_ms: 1000,
        }),
        {
          where: {
            report_key: 'astra_report',
            status: 'RUNNING',
          },
        }
      );
      expect(loggerErrorMock).toHaveBeenCalledWith('MvJobsControl: set failed', {
        reportKey: 'astra_report',
        errorMessage: 'Refresh failed',
        executionDurationMs: 1000,
      });
      expect(loggerWarnMock).not.toHaveBeenCalled();
    });

    test('when no row is RUNNING, logs warn and returns 0', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([0]);

      const rows = await mod.setFailed({
        reportKey: 'astra_report',
        errorMessage: 'Refresh failed',
      });

      expect(rows).toBe(0);
      expect(loggerWarnMock).toHaveBeenCalledWith(
        'MvJobsControl: setFailed had no effect (row not RUNNING)',
        { reportKey: 'astra_report' }
      );
      expect(loggerErrorMock).not.toHaveBeenCalledWith(
        'MvJobsControl: set failed',
        expect.anything()
      );
    });

    test('handles null errorMessage and executionDurationMs', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([1]);

      await mod.setFailed({ reportKey: 'astra_report' });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'FAILED',
          error_message: null,
          execution_duration_ms: null,
        }),
        {
          where: {
            report_key: 'astra_report',
            status: 'RUNNING',
          },
        }
      );
    });

    test('on throw returns 0 and logs error', async () => {
      const { mod } = await importService();
      updateMock.mockRejectedValue(new Error('DB error'));

      const rows = await mod.setFailed({
        reportKey: 'astra_report',
        errorMessage: 'Refresh failed',
      });

      expect(rows).toBe(0);
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'setFailed failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('setNextRun', () => {
    test('updates next_run_at for report', async () => {
      const { mod } = await importService();
      updateMock.mockResolvedValue([1]);
      const nextRunAt = new Date('2025-03-10T00:00:00.000Z');

      await mod.setNextRun({ reportKey: 'astra_report', nextRunAt });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          next_run_at: nextRunAt,
        }),
        { where: { report_key: 'astra_report' } }
      );
    });

    test('logs error when update throws', async () => {
      const { mod } = await importService();
      updateMock.mockRejectedValue(new Error('DB error'));

      await mod.setNextRun({ reportKey: 'astra_report', nextRunAt: new Date() });

      expect(loggerErrorMock).toHaveBeenCalledWith(
        'setNextRun failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('hasRunSuccessToday', () => {
    test('returns false when job not found', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue(null);

      const result = await mod.hasRunSuccessToday('astra_report');

      expect(result).toBe(false);
    });

    test('returns false when last_success_at is null', async () => {
      const { mod } = await importService();
      findOneMock.mockResolvedValue({ report_key: 'astra_report', last_success_at: null });

      const result = await mod.hasRunSuccessToday('astra_report');

      expect(result).toBe(false);
    });

    test('returns true when last_success_at is today', async () => {
      const { mod } = await importService();
      const today = new Date();
      findOneMock.mockResolvedValue({
        report_key: 'astra_report',
        last_success_at: today,
      });

      const result = await mod.hasRunSuccessToday('astra_report');

      expect(result).toBe(true);
    });

    test('returns false when last_success_at is yesterday', async () => {
      const { mod } = await importService();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      findOneMock.mockResolvedValue({
        report_key: 'astra_report',
        last_success_at: yesterday,
      });

      const result = await mod.hasRunSuccessToday('astra_report');

      expect(result).toBe(false);
    });

    test('logs error when findOne throws', async () => {
      const { mod } = await importService();
      findOneMock.mockRejectedValue(new Error('DB error'));

      const result = await mod.hasRunSuccessToday('astra_report');

      expect(result).toBe(false);
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'hasRunSuccessToday failed',
        expect.objectContaining({ reportKey: 'astra_report', error: 'DB error' })
      );
    });
  });

  describe('MV_JOB_STATUS', () => {
    test('exports STATUS with SCHEDULED, RUNNING, COMPLETED, FAILED', async () => {
      const { mod } = await importService();
      expect(mod.MV_JOB_STATUS).toEqual({
        SCHEDULED: 'SCHEDULED',
        RUNNING: 'RUNNING',
        COMPLETED: 'COMPLETED',
        FAILED: 'FAILED',
      });
    });
  });
});
