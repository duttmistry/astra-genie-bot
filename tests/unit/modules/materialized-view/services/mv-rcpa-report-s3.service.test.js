import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-rcpa-report-s3.service.js';

describe('mv-rcpa-report-s3.service', () => {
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

  test('creates RCPA report MV and updates sync state', async () => {
    const { createRcpaReportS3MV } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 8 }]]);

    const result = await createRcpaReportS3MV();

    expect(queryMock.mock.calls[0][0]).toContain('mv_rcpa_report_s3');
    expect(queryMock.mock.calls[0][0]).toContain('DATE_TRUNC');
    expect(queryMock.mock.calls[0][0]).toContain('rcpa_report_s3');
    expect(queryMock.mock.calls[0][0]).toContain('PC_HIERARCHY');
    expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith('rcpa_report_s3', 'rcpa');
    expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('rcpa');
    expect(result).toEqual({
      success: true,
      message: 'RCPA Report S3 materialized view created successfully',
      recordCount: 8,
    });
  });

  test('returns failure when MV creation throws', async () => {
    const { createRcpaReportS3MV } = await importModule();
    const error = new Error('failed');
    queryMock.mockRejectedValueOnce(error);

    const result = await createRcpaReportS3MV();

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to create RCPA Report S3 materialized view',
      {
        error: 'failed',
        stack: error.stack,
      }
    );
    expect(result).toEqual({
      success: false,
      message: 'RCPA Report S3 materialized view creation failed',
      recordCount: 0,
      error: 'failed',
    });
  });
});
