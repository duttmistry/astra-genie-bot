import { jest } from '@jest/globals';

const SERVICE_PATH =
  '../../../../src/modules/gbq-s3-data-sync/services/dataSyncTrigger.service.js';

describe('dataSyncTrigger.service', () => {
  let mockTrigger;
  let mockFindOne;

  const setupMocks = async () => {
    jest.resetModules();
    mockTrigger = jest.fn();
    mockFindOne = jest.fn();

    jest.unstable_mockModule(
      '../../../../src/modules/gbq-s3-data-sync/queue-manager/s3ImportQueue.service.js',
      () => ({
        default: { trigger: mockTrigger },
      })
    );

    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        GbqAppS3SyncLogs: { findOne: mockFindOne },
      },
    }));

    return await import(SERVICE_PATH);
  };

  // ──────────────────────────────────────────────────────────
  // triggerSyncJob
  // ──────────────────────────────────────────────────────────
  describe('triggerSyncJob', () => {
    test('calls queueService.trigger() once', async () => {
      const { triggerSyncJob } = await setupMocks();

      await triggerSyncJob();

      expect(mockTrigger).toHaveBeenCalledTimes(1);
    });

    test('resolves without returning a value', async () => {
      const { triggerSyncJob } = await setupMocks();

      const result = await triggerSyncJob();

      expect(result).toBeUndefined();
    });

    test('does not pass logDetails to queueService.trigger', async () => {
      const { triggerSyncJob } = await setupMocks();

      await triggerSyncJob({ some: 'details' });

      expect(mockTrigger).toHaveBeenCalledWith();
    });

    test('rethrows if queueService.trigger throws synchronously', async () => {
      const { triggerSyncJob } = await setupMocks();
      const err = new Error('Queue failure');
      mockTrigger.mockImplementation(() => { throw err; });

      await expect(triggerSyncJob()).rejects.toThrow('Queue failure');
    });
  });

  // ──────────────────────────────────────────────────────────
  // fetchPendingProcessToExecute
  // ──────────────────────────────────────────────────────────
  describe('fetchPendingProcessToExecute', () => {
    test('calls GbqAppS3SyncLogs.findOne with correct options', async () => {
      const { fetchPendingProcessToExecute } = await setupMocks();
      const fakeRecord = { id: 'abc-123', process_name: 'ASTRA_REPORT' };
      mockFindOne.mockResolvedValue(fakeRecord);

      const result = fetchPendingProcessToExecute();

      expect(mockFindOne).toHaveBeenCalledTimes(1);
      const callArgs = mockFindOne.mock.calls[0][0];
      // verify order
      expect(callArgs.order).toEqual([['created_at', 'ASC']]);
      // verify where keys exist (Op symbols are dynamic; check structure)
      const whereKeys = Object.getOwnPropertySymbols(callArgs.where.status);
      expect(whereKeys.length).toBeGreaterThan(0);
      // resolved value passes through
      await expect(result).resolves.toEqual(fakeRecord);
    });

    test('returns the promise from findOne directly', async () => {
      const { fetchPendingProcessToExecute } = await setupMocks();
      const fakeRecord = { id: 'xyz-456' };
      mockFindOne.mockResolvedValue(fakeRecord);

      const returned = fetchPendingProcessToExecute();

      // should be a thenable (promise)
      expect(typeof returned.then).toBe('function');
      await expect(returned).resolves.toEqual(fakeRecord);
    });

    test('returns null when no pending record exists', async () => {
      const { fetchPendingProcessToExecute } = await setupMocks();
      mockFindOne.mockResolvedValue(null);

      const result = fetchPendingProcessToExecute();

      await expect(result).resolves.toBeNull();
    });

    test('rejects when findOne throws (propagates error)', async () => {
      const { fetchPendingProcessToExecute } = await setupMocks();
      const err = new Error('DB connection lost');
      mockFindOne.mockImplementation(() => {
        throw err;
      });

      await expect(fetchPendingProcessToExecute()).rejects.toThrow('DB connection lost');
    });
  });
});
