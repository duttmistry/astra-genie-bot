import { jest as jestMock } from '@jest/globals';

const SERVICE_PATH = '../../../src/services/export-scheduler.service.js';
const QUEUE_SERVICE_PATH = '../../../src/services/export-queue.service.js';

describe.skip('export-scheduler.service', () => {
  let ExecuteReportsRequestLogMock;
  let ExportSchedulerJobMock;
  let enqueueExportJobMock;
  let loggerErrorMock;
  let loggerInfoMock;

  beforeEach(() => {
    jestMock.resetModules();

    ExecuteReportsRequestLogMock = {
      create: jestMock.fn(),
    };

    ExportSchedulerJobMock = {
      create: jestMock.fn(),
    };

    enqueueExportJobMock = jestMock.fn();

    loggerErrorMock = jestMock.fn();
    loggerInfoMock = jestMock.fn();

    // stub the queue service import
    jestMock.unstable_mockModule(QUEUE_SERVICE_PATH, () => ({
      enqueueExportJob: enqueueExportJobMock,
    }));

    // stub logger
    jestMock.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        error: loggerErrorMock,
        info: loggerInfoMock,
      },
    }));

    // stub db models
    jestMock.unstable_mockModule('../../../src/models/index.js', () => ({
      ExecuteReportsRequestLog: ExecuteReportsRequestLogMock,
      ExportSchedulerJob: ExportSchedulerJobMock,
    }));
  });

  const importService = async () => {
    const mod = await import(SERVICE_PATH);
    return mod;
  };

  it('should create scheduler and export job, linking ids', async () => {
    // arrange
    const fakeRequestLog = { update: jestMock.fn().mockResolvedValue(undefined) };
    const fakeSchedulerJob = { job_id: 'sch-1', update: jestMock.fn().mockResolvedValue(undefined) };
    ExecuteReportsRequestLogMock.create.mockResolvedValue(fakeRequestLog);
    ExportSchedulerJobMock.create.mockResolvedValue(fakeSchedulerJob);
    enqueueExportJobMock.mockResolvedValue('exp-123');

    const { enqueueSchedulerJob } = await importService();

    const payload = { email: 'a@b.com', reportKey: 'test', isAdmin: false };
    const result = await enqueueSchedulerJob(payload, 999);

    expect(ExecuteReportsRequestLogMock.create).toHaveBeenCalledWith(
      expect.objectContaining({ request_payload: payload })
    );
    expect(ExportSchedulerJobMock.create).toHaveBeenCalledWith(
      expect.objectContaining({ payload, schedule_id: 999, is_report_schedule: true })
    );
    expect(enqueueExportJobMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'a@b.com',
        reportKey: 'test',
        isReportSchedule: true,
      })
    );
    expect(fakeSchedulerJob.update).toHaveBeenCalledWith({ export_job_id: 'exp-123' });
    expect(fakeRequestLog.update).toHaveBeenCalledWith({ export_job_id: 'exp-123' });
    expect(result).toEqual({ schedulerJobId: 'sch-1', exportJobId: 'exp-123' });
    expect(loggerInfoMock).toHaveBeenCalledWith('Scheduler job enqueued', expect.any(Object));
  });
});
