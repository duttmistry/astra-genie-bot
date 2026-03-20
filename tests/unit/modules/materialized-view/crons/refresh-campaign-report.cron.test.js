import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/crons/refresh-campaign-report.cron.js';

describe('refresh-campaign-report.cron', () => {
  let createMvRefreshCronMock;
  let createCampaignReportS3MVMock;
  let seedAdminRequestCacheForReportsMock;

  const importModule = async () => {
    jest.resetModules();
    createMvRefreshCronMock = jest.fn();
    createCampaignReportS3MVMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn();

    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/services/mv-campaign-report-s3.service.js',
      () => ({
        createCampaignReportS3MV: createCampaignReportS3MVMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/services/admin-cache-seed.service.js', () => ({
      seedAdminRequestCacheForReports: seedAdminRequestCacheForReportsMock,
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/crons/mv-refresh-cron.factory.js',
      () => ({
        createMvRefreshCron: createMvRefreshCronMock,
      })
    );

    await import(MODULE_PATH);
  };

  test('registers cron with expected config and callbacks', async () => {
    process.env.CAMPAIGN_REPORT_MV_CRON_TIME = '5 1 * * *';
    await importModule();

    expect(createMvRefreshCronMock).toHaveBeenCalledTimes(1);
    const config = createMvRefreshCronMock.mock.calls[0][0];
    expect(config).toMatchObject({
      jobName: 'refresh-campaign-report-mv',
      reportKey: 'campaign_report',
      cronTime: '5 1 * * *',
      enabledEnvKey: 'CAMPAIGN_REPORT_MV_CRON_ENABLED',
      afterRunSuccessLabel: 'Admin cache seed completed for ["campaign_report"]',
      afterRunFailureAuditMessage:
        'Admin cache seed failed after MV refresh for ["campaign_report"]',
    });

    createCampaignReportS3MVMock.mockResolvedValueOnce({ success: true, recordCount: 9 });
    await expect(config.run()).resolves.toEqual({ success: true, recordCount: 9 });
    expect(config.buildDetails({ recordCount: 7 })).toBe('Records: 7');
    await config.afterRun();
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['campaign_report']);
  });

  test('run callback throws configured fallback error when MV refresh fails', async () => {
    delete process.env.CAMPAIGN_REPORT_MV_CRON_TIME;
    await importModule();
    const config = createMvRefreshCronMock.mock.calls[0][0];
    createCampaignReportS3MVMock.mockResolvedValueOnce({ success: false });

    await expect(config.run()).rejects.toThrow('Campaign Report MV refresh failed');
    expect(config.cronTime).toBe('0 0 * * *');
  });
});
