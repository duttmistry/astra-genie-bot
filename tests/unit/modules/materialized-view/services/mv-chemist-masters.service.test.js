import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-chemist-masters.service.js';

describe('mv-chemist-masters.service', () => {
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

  test('creates chemist masters MV and updates sync state', async () => {
    const { createChemistMastersMV } = await importModule();
    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 5 }]]);

    const result = await createChemistMastersMV();

    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(queryMock.mock.calls[0][0]).toContain('mv_chemist_masters');
    expect(queryMock.mock.calls[0][0]).toContain('chemist_masters_s3');
    expect(queryMock.mock.calls[0][0]).toContain('gbq_vertical_division_mapping');
    expect(queryMock.mock.calls[1][0]).toContain('COUNT(*)::int AS count');
    expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
      'chemist_masters_s3',
      'chemist_masters'
    );
    expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('chemist_masters');
    expect(result).toEqual({
      success: true,
      message: 'Chemist Masters materialized view created successfully',
      recordCount: 5,
    });
  });

  test('returns failure when MV creation throws', async () => {
    const { createChemistMastersMV } = await importModule();
    const error = new Error('boom');
    queryMock.mockRejectedValueOnce(error);

    const result = await createChemistMastersMV();

    expect(loggerMock.error).toHaveBeenCalledWith(
      'Failed to create Chemist Masters materialized view',
      {
        error: 'boom',
        stack: error.stack,
      }
    );
    expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
    expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: false,
      message: 'Chemist Masters materialized view creation failed',
      recordCount: 0,
      error: 'boom',
    });
  });
});
