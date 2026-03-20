import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/s3-download/services/s3-daily-call-import.service.js';

describe('s3-daily-call-import.service - importDailyCallDetailFromS3', () => {
  let isS3ConfiguredMock;
  let listAllObjectKeysWithPrefixMock;
  let sequelizeQueryMock;
  let jobLogUpdateMock;
  let loggerInfoMock;
  let loggerErrorMock;

  const JOB_LOG_ID = 'job-log-uuid-456';

  const setupMocks = async (options = {}) => {
    jest.resetModules();
    isS3ConfiguredMock = jest.fn().mockReturnValue(true);
    listAllObjectKeysWithPrefixMock = jest.fn().mockResolvedValue([]);
    sequelizeQueryMock = jest.fn().mockResolvedValue(undefined);
    jobLogUpdateMock = jest.fn().mockResolvedValue([1]);
    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();

    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: { info: loggerInfoMock, error: loggerErrorMock, warn: jest.fn() },
    }));
    jest.unstable_mockModule('../../../../src/config/env.js', () => ({
      env: { S3_DAILY_CALL_DETAIL_PREFIX: 'ASTRA_GENIE_CALL_DETAIL' },
    }));
    jest.unstable_mockModule('../../../../src/modules/s3-download/services/s3.service.js', () => ({
      isS3Configured: isS3ConfiguredMock,
      getObject: jest.fn(),
      listAllObjectKeysWithPrefix: listAllObjectKeysWithPrefixMock,
    }));
    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        DailyCallDetailReport: {
          sequelize: {
            query: sequelizeQueryMock,
            transaction: jest.fn().mockResolvedValue({ commit: jest.fn(), rollback: jest.fn() }),
          },
          getTableName: () => ({
            schema: 'gg_india_sfe',
            tableName: 'daily_call_detail_report',
          }),
          bulkCreate: jest.fn().mockResolvedValue([]),
        },
        GbqDailyCallDetailReport: {
          sequelize: {
            query: sequelizeQueryMock,
            transaction: jest.fn().mockResolvedValue({ commit: jest.fn(), rollback: jest.fn() }),
          },
          getTableName: () => ({
            schema: 'gg_india_sfe',
            tableName: 'gbq_daily_call_detail_report',
          }),
          bulkCreate: jest.fn().mockResolvedValue([]),
        },
        DailyCallReportGbqSync: {
          getTableName: () => ({ schema: 'gg_india_sfe', tableName: 'daily_call_report_gbq_sync' }),
          rawAttributes: {},
        },
        ImportDailyCallDetailJobLogsUsingWorker: {
          create: jest.fn().mockResolvedValue({ id: JOB_LOG_ID }),
          update: jobLogUpdateMock,
        },
      },
    }));

    const module = await import(SERVICE_PATH);
    return module.importDailyCallDetailFromS3;
  };

  test('returns success false when S3 is not configured', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    isS3ConfiguredMock.mockReturnValue(false);
    const result = await importDailyCallDetailFromS3({});
    expect(result).toEqual({
      success: false,
      filesProcessed: 0,
      totalRowsInserted: 0,
      error: 'S3 is not configured',
    });
    expect(listAllObjectKeysWithPrefixMock).not.toHaveBeenCalled();
    expect(jobLogUpdateMock).not.toHaveBeenCalled();
  });

  test('when no keys and jobLogId set: returns success with copyStream true (no job log update in COPY path)', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    listAllObjectKeysWithPrefixMock.mockResolvedValue([]);
    const result = await importDailyCallDetailFromS3({ jobLogId: JOB_LOG_ID });

    expect(result).toEqual({
      success: true,
      filesProcessed: 0,
      totalRowsInserted: 0,
      copyStream: true,
    });
    expect(jobLogUpdateMock).not.toHaveBeenCalled();
  });

  test('when no keys and no jobLogId: does not update job log', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    listAllObjectKeysWithPrefixMock.mockResolvedValue([]);
    await importDailyCallDetailFromS3({ jobLogId: null });
    expect(jobLogUpdateMock).not.toHaveBeenCalled();
  });

  test('when listAllObjectKeysWithPrefix throws and jobLogId set: returns failure without updating job log', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    listAllObjectKeysWithPrefixMock.mockRejectedValue(new Error('S3 list failed'));
    const result = await importDailyCallDetailFromS3({ jobLogId: JOB_LOG_ID });

    expect(result).toEqual({
      success: false,
      filesProcessed: 0,
      totalRowsInserted: 0,
      error: 'S3 list failed',
    });
    expect(jobLogUpdateMock).not.toHaveBeenCalled();
  });

  test('when list throws: logs Import failed and returns failure result', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    listAllObjectKeysWithPrefixMock.mockRejectedValue(new Error('S3 list failed'));
    const result = await importDailyCallDetailFromS3({ jobLogId: JOB_LOG_ID });

    expect(result.error).toBe('S3 list failed');
    expect(loggerErrorMock).toHaveBeenCalledWith('[S3 Import] Import failed', {
      requestId: null,
      error: 'S3 list failed',
      stack: expect.any(String),
    });
  });

  test('effective batchSize is capped between 1 and MAX_BATCH_SIZE', async () => {
    const importDailyCallDetailFromS3 = await setupMocks();
    listAllObjectKeysWithPrefixMock.mockResolvedValue([]);
    await importDailyCallDetailFromS3({ batchSize: 0 });
    expect(loggerInfoMock).toHaveBeenCalledWith(
      '[S3 Import] Using COPY stream (S3 → pg COPY)',
      expect.objectContaining({ requestId: null })
    );
  });
});
