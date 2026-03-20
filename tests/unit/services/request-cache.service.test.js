import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../src/services/request-cache.service.js';

describe('request-cache.service', () => {
  let createMock;
  let destroyMock;
  let updateMock;
  let transactionMock;
  let queryMock;
  let loggerInfoMock;
  let loggerWarnMock;
  let loggerErrorMock;
  let checkSharePointFileExistsMock;

  const QueryTypes = { SELECT: 'SELECT' };

  const importService = async () => {
    jest.resetModules();

    createMock = jest.fn().mockResolvedValue(undefined);
    destroyMock = jest.fn().mockResolvedValue(undefined);
    updateMock = jest.fn().mockResolvedValue(undefined);
    transactionMock = jest.fn().mockResolvedValue({
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
    });
    // findDuplicateCachedRequest uses sequelize.query with QueryTypes.SELECT and returns rows array directly
    queryMock = jest.fn().mockResolvedValue([]);

    loggerInfoMock = jest.fn();
    loggerWarnMock = jest.fn();
    loggerErrorMock = jest.fn();

    checkSharePointFileExistsMock = jest.fn();

    jest.unstable_mockModule('../../../src/models/index.js', () => ({
      default: {
        CachedRequest: {
          create: createMock,
          destroy: destroyMock,
          update: updateMock,
        },
        ArchivedRequest: {},
        sequelize: {
          transaction: transactionMock,
          query: queryMock,
          QueryTypes,
        },
      },
    }));

    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    jest.unstable_mockModule('../../../src/utils/sharepoint.util.js', () => ({
      checkSharePointFileExists: checkSharePointFileExistsMock,
    }));

    const mod = await import(SERVICE_PATH);
    return mod;
  };

  test('findDuplicateCachedRequest normalizes params and queries by email for non-admin', async () => {
    const { findDuplicateCachedRequest } = await importService();

    const row = { id: 1, sharepoint_url: null };
    queryMock.mockResolvedValueOnce([row]);

    const result = await findDuplicateCachedRequest({
      email: ' User@Example.com ',
      reportKey: ' Astra_Report ',
      filters: { Month: 'Current_Month' },
      isAdmin: false,
    });

    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('user_email = :user_email'),
      expect.objectContaining({
        replacements: expect.objectContaining({
          report_key: 'astra_report',
          is_admin: false,
          user_email: 'user@example.com',
          filters_json: expect.any(String),
        }),
        type: 'SELECT',
      })
    );
    expect(result).toEqual(row);
  });

  test('findDuplicateCachedRequest normalizes nested filter objects and arrays', async () => {
    const { findDuplicateCachedRequest } = await importService();
    queryMock.mockResolvedValueOnce([{ id: 2, sharepoint_url: null }]);
    const result = await findDuplicateCachedRequest({
      email: 'u@e.com',
      reportKey: 'astra_report',
      filters: {
        month: 'All',
        division: ['D1', 'D2'],
        cluster: ['c1'],
        custom: { level: 'X' },
      },
      isAdmin: false,
    });
    expect(result).toEqual({ id: 2, sharepoint_url: null });
    const replacements = queryMock.mock.calls[0][1].replacements;
    const parsed = JSON.parse(replacements.filters_json);
    expect(parsed.division).toEqual(['d1', 'd2']);
    expect(parsed.cluster).toEqual(['c1']);
  });

  test('findDuplicateCachedRequest omits email from where for admin', async () => {
    const { findDuplicateCachedRequest } = await importService();

    queryMock.mockResolvedValueOnce([]);

    const result = await findDuplicateCachedRequest({
      email: 'admin@example.com',
      reportKey: 'astra_report',
      filters: { month: 'CURRENT_MONTH' },
      isAdmin: true,
    });

    expect(queryMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /report_key = :report_key.*is_admin = :is_admin.*filters = :filters_json::jsonb/
      ),
      expect.objectContaining({
        replacements: expect.not.objectContaining({ user_email: expect.anything() }),
        type: 'SELECT',
      })
    );
    expect(result).toBeNull();
  });

  test('createCachedRequest logs info on success and logs error but does not throw on failure', async () => {
    const { createCachedRequest } = await importService();

    // success path
    await createCachedRequest({
      email: 'User@Example.com',
      reportKey: 'Astra_Report',
      filters: { month: 'Current_Month' },
      isAdmin: false,
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Request cache miss - created new cached_requests row',
      expect.objectContaining({
        email: 'user@example.com',
        report_key: 'astra_report',
        isAdmin: false,
      })
    );

    // failure path: create throws, but function does not rethrow
    createMock.mockRejectedValueOnce(new Error('DB error'));
    await createCachedRequest({
      email: 'User@Example.com',
      reportKey: 'Astra_Report',
      filters: {},
      isAdmin: true,
    });

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error creating cached_requests entry',
      expect.objectContaining({
        email: 'User@Example.com',
        report_key: 'Astra_Report',
        isAdmin: true,
        error: 'DB error',
      })
    );
  });

  test('handleRequestCachingOnEnqueue returns cached result when SharePoint URL exists and is valid', async () => {
    const { handleRequestCachingOnEnqueue } = await importService();

    queryMock.mockResolvedValueOnce([
      {
        id: 10,
        sharepoint_url: 'https://sharepoint/file',
        filename: 'report.xlsx',
      },
    ]);
    checkSharePointFileExistsMock.mockResolvedValueOnce(true);

    const result = await handleRequestCachingOnEnqueue({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: { month: 'Current_Month' },
      isAdmin: false,
    });

    expect(checkSharePointFileExistsMock).toHaveBeenCalledWith('https://sharepoint/file');
    expect(result).toEqual({
      fromCache: true,
      sharepoint_url: 'https://sharepoint/file',
      filename: 'report.xlsx',
    });
    expect(createMock).not.toHaveBeenCalled();
  });

  test('handleRequestCachingOnEnqueue deletes stale cache when SharePoint file missing', async () => {
    const { handleRequestCachingOnEnqueue } = await importService();

    queryMock.mockResolvedValueOnce([{ id: 11, sharepoint_url: 'https://sharepoint/missing' }]);
    checkSharePointFileExistsMock.mockResolvedValueOnce(false);

    const result = await handleRequestCachingOnEnqueue({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: { month: 'Current_Month' },
      isAdmin: false,
    });

    expect(destroyMock).toHaveBeenCalledWith({ where: { id: 11 } });
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(result).toBeNull();
  });

  test('handleRequestCachingOnEnqueue deletes entries without SharePoint URL and creates new cache', async () => {
    const { handleRequestCachingOnEnqueue } = await importService();

    queryMock.mockResolvedValueOnce([{ id: 12, sharepoint_url: null }]);

    const result = await handleRequestCachingOnEnqueue({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: true,
    });

    expect(destroyMock).toHaveBeenCalledWith({ where: { id: 12 } });
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(result).toBeNull();
  });

  test('handleRequestCachingOnEnqueue logs error and returns null when findDuplicateCachedRequest throws', async () => {
    const { handleRequestCachingOnEnqueue } = await importService();

    queryMock.mockRejectedValueOnce(new Error('Lookup failure'));

    const result = await handleRequestCachingOnEnqueue({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: false,
    });

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error handling request cache on enqueue',
      expect.objectContaining({
        report_key: 'astra_report',
        error: 'Lookup failure',
      })
    );
    expect(result).toBeNull();
  });

  test('handleRequestCachingOnEnqueue cache miss creates new entry and returns null', async () => {
    const { handleRequestCachingOnEnqueue } = await importService();

    queryMock.mockResolvedValueOnce([]);

    const result = await handleRequestCachingOnEnqueue({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: { month: 'all' },
      isAdmin: true,
    });

    expect(result).toBeNull();
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Request cache miss (no existing cached_requests row)',
      expect.objectContaining({ report_key: 'astra_report', isAdmin: true })
    );
  });

  test('updateCachedRequestSharePointUrl updates existing cache and logs, skips when no sharepointUrl or no existing row', async () => {
    const { updateCachedRequestSharePointUrl } = await importService();

    await updateCachedRequestSharePointUrl({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: false,
      sharepointUrl: null,
      filename: null,
    });
    expect(queryMock).not.toHaveBeenCalled();

    queryMock.mockResolvedValueOnce([]);
    await updateCachedRequestSharePointUrl({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: false,
      sharepointUrl: 'https://sharepoint/file',
      filename: 'file.xlsx',
    });
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'No matching cached_requests row found when trying to update sharepoint_url (possibly already invalidated or cleaned up)',
      expect.any(Object)
    );

    queryMock.mockResolvedValueOnce([{ id: 20 }]);
    await updateCachedRequestSharePointUrl({
      email: 'user@example.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: true,
      sharepointUrl: 'https://sharepoint/file2',
      filename: 'report2.xlsx',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sharepoint_url: 'https://sharepoint/file2',
        filename: 'report2.xlsx',
      }),
      expect.objectContaining({ where: { id: 20 } })
    );
  });

  test('updateCachedRequestSharePointUrl logs error when update throws', async () => {
    const { updateCachedRequestSharePointUrl } = await importService();
    queryMock.mockResolvedValueOnce([{ id: 21 }]);
    updateMock.mockRejectedValueOnce(new Error('Update failed'));
    await updateCachedRequestSharePointUrl({
      email: 'u@e.com',
      reportKey: 'astra_report',
      filters: {},
      isAdmin: true,
      sharepointUrl: 'https://sp/file',
      filename: 'f.xlsx',
    });
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error updating cached_requests.sharepoint_url and filename',
      expect.objectContaining({ error: 'Update failed' })
    );
  });

  test('invalidateCacheForReportKey moves rows to archive and logs, handles errors by rolling back', async () => {
    const { invalidateCacheForReportKey } = await importService();

    queryMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce([{ rowCount: 3 }]);
    await invalidateCacheForReportKey('astra_report');

    expect(queryMock).toHaveBeenCalledTimes(2);
    const [insertSQL] = queryMock.mock.calls[0];
    expect(insertSQL).toContain('INSERT INTO "gg_india_sfe"."archived_requests"');

    const [deleteSQL] = queryMock.mock.calls[1];
    expect(deleteSQL).toContain('DELETE FROM "gg_india_sfe"."cached_requests"');

    const firstTrx = await transactionMock.mock.results[0].value;
    expect(firstTrx.commit).toHaveBeenCalled();
    expect(loggerInfoMock).toHaveBeenCalledWith(
      'Request cache invalidated due to materialized view refresh',
      expect.objectContaining({
        report_key: 'astra_report',
      })
    );

    // Error path: query throws, transaction is rolled back
    queryMock.mockReset();
    const failingTrx = {
      commit: jest.fn(),
      rollback: jest.fn().mockResolvedValue(undefined),
    };
    transactionMock.mockResolvedValueOnce(failingTrx);
    queryMock.mockRejectedValueOnce(new Error('TX error'));

    await invalidateCacheForReportKey('astra_report');

    expect(failingTrx.rollback).toHaveBeenCalled();
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Error invalidating request cache for report_key',
      expect.objectContaining({
        report_key: 'astra_report',
        error: 'TX error',
      })
    );
  });
});
