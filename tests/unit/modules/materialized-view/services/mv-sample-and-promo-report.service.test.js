import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../../src/modules/materialized-view/services/mv-sample-and-promo-report.service.js';

describe('mv-sample-and-promo-report.service', () => {
  let queryMock;
  let envMock;
  let loggerMock;
  let updateLastGbqSyncDateMock;
  let invalidateCacheForReportKeyMock;
  let consoleLogSpy;
  let consoleErrorSpy;

  const importService = async () => {
    jest.resetModules();

    queryMock = jest.fn();
    envMock = { DB_SCHEMA: 'gg_india_sfe' };
    loggerMock = { info: jest.fn(), error: jest.fn() };
    updateLastGbqSyncDateMock = jest.fn().mockResolvedValue(undefined);
    invalidateCacheForReportKeyMock = jest.fn().mockResolvedValue(undefined);
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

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

  afterEach(() => {
    consoleLogSpy?.mockRestore();
    consoleErrorSpy?.mockRestore();
  });

  describe('createSampleAndPromoReportMV', () => {
    test('creates MV, updates sync date, invalidates cache, and returns success with record count', async () => {
      const { createSampleAndPromoReportMV } = await importService();
      queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([[{ count: 25 }]]);

      const result = await createSampleAndPromoReportMV();

      expect(queryMock).toHaveBeenCalledTimes(2);
      expect(queryMock.mock.calls[0][0]).toContain('mv_sample_and_promo_report');
      expect(queryMock.mock.calls[0][0]).toContain('gbq_vertical_division_mapping');
      expect(queryMock.mock.calls[0][0]).toContain('vertical');
      expect(queryMock.mock.calls[1][0]).toMatch(/COUNT\(\*\).*mv_sample_and_promo_report/);
      expect(updateLastGbqSyncDateMock).toHaveBeenCalledWith(
        'sample_and_promo_report',
        'sample_and_promo'
      );
      expect(invalidateCacheForReportKeyMock).toHaveBeenCalledWith('sample_and_promo');
      expect(loggerMock.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'Sample and Promo Report materialized view created successfully, records: 25'
        )
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Sample and Promo Report materialized view created successfully, records: 25'
        )
      );
      expect(result).toEqual({
        success: true,
        message: 'Sample and Promo Report materialized view created successfully',
        recordCount: 25,
      });
    });

    test('on sequelize error returns failure and logs error', async () => {
      const { createSampleAndPromoReportMV } = await importService();
      const err = new Error('Syntax error in SQL');
      queryMock.mockRejectedValueOnce(err);

      const result = await createSampleAndPromoReportMV();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ Failed to create Sample and Promo Report materialized view',
        err
      );
      expect(loggerMock.error).toHaveBeenCalledWith(
        'Failed to create Sample and Promo Report materialized view',
        { error: err.message, stack: err.stack }
      );
      expect(result).toEqual({
        success: false,
        message: 'Sample and Promo Report materialized view creation failed',
        recordCount: 0,
        error: 'Syntax error in SQL',
      });
      expect(updateLastGbqSyncDateMock).not.toHaveBeenCalled();
      expect(invalidateCacheForReportKeyMock).not.toHaveBeenCalled();
    });
  });
});
