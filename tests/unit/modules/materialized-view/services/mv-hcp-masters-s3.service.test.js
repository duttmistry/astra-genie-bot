/**
 * Unit tests for mv-hcp-masters-s3.service.js
 */
import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-hcp-masters-s3.service.js';

describe('mv-hcp-masters-s3.service', () => {
  let queryMock;
  let envMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;

  const importService = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    envMock = { DB_SCHEMA: 'gg_india_sfe' };
    loggerMock = { info: jest.fn(), error: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);

    jest.unstable_mockModule('../../../../../src/config/database.js', () => ({
      sequelize: { query: queryMock },
    }));
    jest.unstable_mockModule('../../../../../src/config/env.js', () => ({
      env: envMock,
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

    return import(SERVICE_PATH);
  };

  describe('createHcpMastersS3MV', () => {
    test('creates MV from hcp_masters_s3, updates sync date, invalidates cache, returns success with record count', async () => {
      const { createHcpMastersS3MV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 42 }]]);

      const result = await createHcpMastersS3MV();

      expect(queryMock).toHaveBeenCalledTimes(2);
      const createSql = queryMock.mock.calls[0][0];
      expect(createSql).toContain('mv_hcp_masters');
      expect(createSql).toContain('hcp_masters_s3');
      // PC_HIERARCHY join should be time_key-aware and based on EMP_POSITION_CODE
      expect(createSql).toContain('LEFT JOIN LATERAL');
      expect(createSql).toContain('FROM gg_india_sfe."PC_HIERARCHY"');
      expect(createSql).toContain('"EMP_POSITION_CODE" = h.emp_position_cd');
      expect(createSql).toContain('"TIME_KEY" <= h.time_key');
      // brand_segmentation and activitytagging should be normalised by splitting/sorting
      expect(createSql).toContain('string_to_array(h.brand_segmentation');
      expect(createSql).toContain('string_to_array(h.activitytagging');
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_hcp_masters/);
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith('hcp_masters_s3', 'hcp_masters');
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('hcp_masters');
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'HCP Masters materialized view created successfully, records: 42'
        )
      );
      expect(result).toEqual({
        success: true,
        message: 'HCP Masters materialized view created successfully',
        recordCount: 42,
      });
    });

    test('on sequelize error returns failure, logs error, and does not update sync or cache', async () => {
      const { createHcpMastersS3MV } = await importService();
      const err = new Error('DB failed');
      queryMock.mockRejectedValueOnce(err);

      const result = await createHcpMastersS3MV();

      expect(loggerMock.error).toHaveBeenCalledWith(
        'Failed to create HCP Masters materialized view',
        { error: 'DB failed', stack: err.stack }
      );
      expect(result).toEqual({
        success: false,
        message: 'HCP Masters materialized view creation failed',
        recordCount: 0,
        error: 'DB failed',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });
  });
});
