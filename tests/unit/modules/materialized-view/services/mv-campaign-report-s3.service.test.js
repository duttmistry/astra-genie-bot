import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-campaign-report-s3.service.js';

describe('mv-campaign-report-s3.service', () => {
  let queryMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;

  const importModule = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    loggerMock = { info: jest.fn(), error: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);

    jest.unstable_mockModule('../../../../../src/config/database.js', () => ({
      sequelize: { query: queryMock },
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: { DB_SCHEMA: 'gg_india_sfe' },
    }));
    jest.unstable_mockModule('../../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule(
      '../../../../../src/modules/materialized-view/utils/mv-common.util.js',
      () => ({
        updateLastGbqSyncDate: updateLastGbqSyncDateMock,
      })
    );
    jest.unstable_mockModule('../../../../../src/services/request-cache.service.js', () => ({
      invalidateCacheForReportKey: invalidateCacheForReportKeyMock,
    }));

    return import(MODULE_PATH);
  };

  test('creates campaign report MV and updates sync state', async () => {
    const { createCampaignReportS3MV } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 11 }]]);

    const result = await createCampaignReportS3MV();

    expect(queryMock.mock.calls[0][0]).toContain('mv_campaign_report');
    expect(queryMock.mock.calls[0][0]).toContain('campaign_report_s3');
    expect(queryMock.mock.calls[0][0]).toContain("COALESCE(f.campaign_name, 'NA')");
    expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith('campaign_report_s3', 'campaign_detail');
    expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('campaign_detail');
    expect(result).toEqual({
      success: true,
      message: 'Campaign Report S3 materialized view created successfully',
      recordCount: 11,
    });
  });

  test('returns failure when MV creation throws', async () => {
    const { createCampaignReportS3MV } = await importModule();
    const error = new Error('broken');
    queryMock.mockRejectedValueOnce(error);

    const result = await createCampaignReportS3MV();

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to create Campaign Report S3 materialized view',
      {
        error: 'broken',
        stack: error.stack,
      }
    );
    expect(result).toEqual({
      success: false,
      message: 'Campaign Report S3 materialized view creation failed',
      recordCount: 0,
      error: 'broken',
    });
  });
});
