import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/crons/refresh-chemist-masters-report.cron.js';

describe('refresh-chemist-masters-report.cron', () => {
  let createMvRefreshCronMock;
  let createChemistMastersMVMock;
  let seedAdminRequestCacheForReportsMock;

  const importModule = async () => {
    jest.resetModules();
    createMvRefreshCronMock = jest.fn();
    createChemistMastersMVMock = jest.fn();
    seedAdminRequestCacheForReportsMock = jest.fn();

    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/services/mv-chemist-masters.service.js',
      () => ({
        createChemistMastersMV: createChemistMastersMVMock,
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
    process.env.CHEMIST_MASTERS_MV_CRON_TIME = '15 2 * * *';
    await importModule();

    const config = createMvRefreshCronMock.mock.calls[0][0];
    expect(config).toMatchObject({
      jobName: 'refresh-chemist-masters-report-mv',
      reportKey: 'chemist_masters',
      cronTime: '15 2 * * *',
      enabledEnvKey: 'CHEMIST_MASTERS_MV_CRON_ENABLED',
    });

    createChemistMastersMVMock.mockResolvedValueOnce({ success: true, recordCount: 4 });
    await expect(config.run()).resolves.toEqual({ success: true, recordCount: 4 });
    expect(config.buildDetails({ recordCount: 4 })).toBe('Records: 4');
    await config.afterRun();
    expect(seedAdminRequestCacheForReportsMock).toHaveBeenCalledWith(['chemist_masters']);
  });

  test('run callback throws configured fallback error when MV refresh fails', async () => {
    delete process.env.CHEMIST_MASTERS_MV_CRON_TIME;
    await importModule();
    const config = createMvRefreshCronMock.mock.calls[0][0];
    createChemistMastersMVMock.mockResolvedValueOnce({ success: false });

    await expect(config.run()).rejects.toThrow('Chemist Masters MV refresh failed');
    expect(config.cronTime).toBe('0 0 * * *');
  });
});
