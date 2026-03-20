import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/utils/gbq-jobs-control-schedule.util.js';

describe('gbq-jobs-control-schedule.util', () => {
  let findOneMock;

  const importModule = async () => {
    jest.resetModules();
    findOneMock = jest.fn();

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        GbqJobsControl: {
          findOne: findOneMock,
        },
      },
    }));

    return import(MODULE_PATH);
  };

  test('getGbqJobNameForReportKey normalizes known keys and rejects invalid values', async () => {
    const { getGbqJobNameForReportKey, REPORT_KEY_TO_GBQ_JOB_NAME } = await importModule();

    expect(REPORT_KEY_TO_GBQ_JOB_NAME.daily_call_report).toBe('ASTRA_GENIE_UAT_CALL_DETAIL');
    expect(getGbqJobNameForReportKey(' daily_call_report ')).toBe(
      'ASTRA_GENIE_UAT_CALL_DETAIL'
    );
    expect(getGbqJobNameForReportKey('unknown')).toBeNull();
    expect(getGbqJobNameForReportKey()).toBeNull();
    expect(getGbqJobNameForReportKey(12)).toBeNull();
  });

  test('returns true when report key has no GBQ mapping', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();

    await expect(isGbqJobReadyForScheduleReport('hcp_masters')).resolves.toBe(true);
    expect(findOneMock).not.toHaveBeenCalled();
  });

  test('returns false when no job record exists', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();
    findOneMock.mockResolvedValueOnce(null);

    await expect(isGbqJobReadyForScheduleReport('astra_report')).resolves.toBe(false);
    expect(findOneMock).toHaveBeenCalledWith({
      where: { job_name: 'ASTRA_GENIE_UAT_ASTRA_REPORT' },
      order: [['run_id', 'DESC']],
    });
  });

  test('returns false when job status is not completed', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();
    findOneMock.mockResolvedValueOnce({
      job_status: 'running',
      updated_at: new Date(),
    });

    await expect(isGbqJobReadyForScheduleReport('daily_call_report')).resolves.toBe(false);
  });

  test('returns false when completed job was not updated today', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();
    findOneMock.mockResolvedValueOnce({
      job_status: 'completed',
      updated_at: '2000-01-01T10:00:00.000Z',
    });

    await expect(isGbqJobReadyForScheduleReport('call_and_rcpa_report')).resolves.toBe(false);
  });

  test('returns true when completed job was updated today', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();
    findOneMock.mockResolvedValueOnce({
      job_status: 'completed',
      updated_at: new Date().toISOString(),
    });

    await expect(isGbqJobReadyForScheduleReport('call_and_rcpa_report')).resolves.toBe(true);
  });

  test('returns false when status is empty or updated_at is missing', async () => {
    const { isGbqJobReadyForScheduleReport } = await importModule();
    findOneMock
      .mockResolvedValueOnce({ job_status: null, updated_at: new Date().toISOString() })
      .mockResolvedValueOnce({ job_status: 'completed', updated_at: null });

    await expect(isGbqJobReadyForScheduleReport('astra_report')).resolves.toBe(false);
    await expect(isGbqJobReadyForScheduleReport('astra_report')).resolves.toBe(false);
  });
});
