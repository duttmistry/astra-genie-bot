import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-sample-and-promo-report-s3.service.js';

describe('mv-sample-and-promo-report-s3.service', () => {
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

  test('creates sample and promo MV and updates sync state', async () => {
    const { createSampleAndPromoReportS3MV } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 6 }]]);

    const result = await createSampleAndPromoReportS3MV();

    expect(queryMock.mock.calls[0][0]).toContain('mv_sample_and_promo_report');
    expect(queryMock.mock.calls[0][0]).toContain('sample_and_promo_report_s3');
    expect(queryMock.mock.calls[0][0]).toContain("THEN 'PROMO'");
    expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
      'sample_and_promo_report_s3',
      'sample_and_promo'
    );
    expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('sample_and_promo');
    expect(result).toEqual({
      success: true,
      message: 'Sample and Promo Report S3 materialized view created successfully',
      recordCount: 6,
    });
  });

  test('returns failure when MV creation throws', async () => {
    const { createSampleAndPromoReportS3MV } = await importModule();
    const error = new Error('db failed');
    queryMock.mockRejectedValueOnce(error);

    const result = await createSampleAndPromoReportS3MV();

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to create Sample and Promo Report S3 materialized view',
      {
        error: 'db failed',
        stack: error.stack,
      }
    );
    expect(result).toEqual({
      success: false,
      message: 'Sample and Promo Report S3 materialized view creation failed',
      recordCount: 0,
      error: 'db failed',
    });
  });
});
