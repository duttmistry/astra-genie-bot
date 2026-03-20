import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../src/services/export-job-expiration.service.js';

describe('export-job-expiration.service', () => {
  const getSiteSettingsMock = jest.fn();
  const updateMock = jest.fn();

  beforeEach(() => {
    jest.resetModules();
    getSiteSettingsMock.mockReset();
    updateMock.mockReset();
  });

  const importService = async () => {
    jest.unstable_mockModule(
      '../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        ExportJob: {
          update: updateMock,
        },
      },
    }));

    const mod = await import(SERVICE_PATH);
    return mod;
  };

  test('getExpiryTimeoutMinutes uses site_settings and falls back on invalid values', async () => {
    const { getExpiryTimeoutMinutes } = await importService();

    // Valid value
    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_minutes: '25' });
    await expect(getExpiryTimeoutMinutes()).resolves.toBe(25);

    // Invalid value -> fallback 15
    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_minutes: 'abc' });
    await expect(getExpiryTimeoutMinutes()).resolves.toBe(15);
  });

  test('isCronEnabled parses truthy flags', async () => {
    const { isCronEnabled } = await importService();

    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_cron_enabled: '1' });
    await expect(isCronEnabled()).resolves.toBe(true);

    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_cron_enabled: 'true' });
    await expect(isCronEnabled()).resolves.toBe(true);

    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_cron_enabled: '0' });
    await expect(isCronEnabled()).resolves.toBe(false);
  });

  test('getCronFrequencyMinutes falls back to default on invalid values', async () => {
    const { getCronFrequencyMinutes } = await importService();

    getSiteSettingsMock.mockResolvedValueOnce({ slow_report_expiry_cron_frequency_minutes: '10' });
    await expect(getCronFrequencyMinutes()).resolves.toBe(10);

    getSiteSettingsMock.mockResolvedValueOnce({
      slow_report_expiry_cron_frequency_minutes: '-5',
    });
    await expect(getCronFrequencyMinutes()).resolves.toBe(20);
  });

  test('expireOldJobs updates SLOW jobs and returns summary', async () => {
    const { expireOldJobs } = await importService();

    // Stub timeout minutes so we control behavior
    getSiteSettingsMock.mockResolvedValue({ slow_report_expiry_minutes: '15' });

    // Sequelize update returns [count, rows]
    updateMock.mockResolvedValueOnce([3, []]);

    const result = await expireOldJobs();

    expect(updateMock).toHaveBeenCalledTimes(1);
    const [updatePayload, options] = updateMock.mock.calls[0];

    expect(updatePayload).toMatchObject({
      status: 'expired',
      error_message: expect.stringContaining('Job expired after'),
    });
    expect(options.where).toMatchObject({
      job_type: 'SLOW',
      status: expect.any(Object),
      created_at: expect.any(Object),
    });

    expect(result).toMatchObject({
      success: true,
      expiredCount: 3,
      timeoutMinutes: 15,
    });
  });

  test('expireOldJobs handles errors gracefully', async () => {
    const { expireOldJobs } = await importService();

    getSiteSettingsMock.mockResolvedValue({ slow_report_expiry_minutes: '15' });
    updateMock.mockRejectedValueOnce(new Error('DB error'));

    const result = await expireOldJobs();

    expect(result.success).toBe(false);
    expect(result.error).toBe('DB error');
  });
});
