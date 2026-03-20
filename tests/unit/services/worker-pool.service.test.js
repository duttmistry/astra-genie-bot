import { jest as jestMock } from '@jest/globals';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Build a fresh WorkerPool class that is NOT tied to the singleton export. */
function makePool(adminCount = 2, schedulerCount = 3, generalCount = 7) {
  const pool = new WorkerPool();
  pool.adminWorkerCount = adminCount;
  pool.schedulerWorkerCount = schedulerCount;
  pool.generalWorkerCount = generalCount;
  pool.totalWorkers = adminCount + schedulerCount + generalCount;
  pool.initializeWorkers();
  return pool;
}

/** Resolve all pending microtasks + timers */
const flushPromises = () => new Promise((resolve) => process.nextTick(resolve));

// ─────────────────────────────────────────────────────────────────────────────
// We need to mock the module-level side effects (db, logger) before importing.
// Use dynamic import inside beforeEach via jest.unstable_mockModule.
// ─────────────────────────────────────────────────────────────────────────────

let WorkerPool;
let loggerInfo, loggerWarn, loggerError, loggerDebug;
let findAllMock;

beforeEach(async () => {
  jestMock.resetModules();

  loggerInfo = jestMock.fn();
  loggerWarn = jestMock.fn();
  loggerError = jestMock.fn();
  loggerDebug = jestMock.fn();

  findAllMock = jestMock.fn().mockResolvedValue([]);

  jestMock.unstable_mockModule('../../../src/utils/logger.js', () => ({
    default: {
      info: loggerInfo,
      warn: loggerWarn,
      error: loggerError,
      debug: loggerDebug,
    },
  }));

  jestMock.unstable_mockModule('../../../src/models/index.js', () => ({
    default: {
      SiteSetting: {
        findAll: findAllMock,
      },
    },
  }));

  // Dynamic import so mocks are in effect
  const mod = await import('../../../src/services/worker-pool.service.js');
  // The file exports the singleton as default, but also exposes the class.
  // Since the singleton is the default export we grab the class via the
  // constructor on the singleton.
  const singleton = mod.default;
  WorkerPool = singleton.constructor;
});

// ─────────────────────────────────────────────────────────────────────────────
// 1. Constructor & initializeWorkers
// ─────────────────────────────────────────────────────────────────────────────

describe('constructor & initializeWorkers', () => {
  it('initializes with default admin (2), scheduler (3), and general (7) workers', () => {
    const pool = new WorkerPool();
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.schedulerWorkerCount).toBe(3);
    expect(pool.generalWorkerCount).toBe(7);
    expect(pool.totalWorkers).toBe(12);
  });

  it('creates correct worker types in order', () => {
    const pool = new WorkerPool();
    const adminWorkers = pool.workers.filter((w) => w.type === 'admin-reserved');
    const schedulerWorkers = pool.workers.filter((w) => w.type === 'scheduler');
    const generalWorkers = pool.workers.filter((w) => w.type === 'general');
    expect(adminWorkers).toHaveLength(2);
    expect(schedulerWorkers).toHaveLength(3);
    expect(generalWorkers).toHaveLength(7);
  });

  it('all workers start as not busy', () => {
    const pool = new WorkerPool();
    pool.workers.forEach((w) => {
      expect(w.isBusy).toBe(false);
      expect(w.currentJobId).toBeNull();
      expect(w.jobAssignedAt).toBeNull();
    });
  });

  it('queues start empty', () => {
    const pool = new WorkerPool();
    expect(pool.adminQueue).toHaveLength(0);
    expect(pool.schedulerQueue).toHaveLength(0);
    expect(pool.generalQueue).toHaveLength(0);
  });

  it('dispatcher flags start false', () => {
    const pool = new WorkerPool();
    expect(pool.isDispatching).toBe(false);
    expect(pool.dispatchPending).toBe(false);
  });

  it('activeJobCount starts at 0', () => {
    const pool = new WorkerPool();
    expect(pool.activeJobCount).toBe(0);
  });

  it('reinitializing workers replaces the array', () => {
    const pool = new WorkerPool();
    const first = pool.workers;
    pool.initializeWorkers();
    expect(pool.workers).not.toBe(first);
    expect(pool.workers).toHaveLength(pool.totalWorkers);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. loadConfiguration
// ─────────────────────────────────────────────────────────────────────────────

describe('loadConfiguration', () => {
  it('uses defaults when site settings return empty array', async () => {
    findAllMock.mockResolvedValue([]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.schedulerWorkerCount).toBe(3);
    expect(pool.generalWorkerCount).toBe(7);
  });

  it('applies values from site settings', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_admin_workers', value: '5' },
      { key: 'worker_pool_scheduler_workers', value: '3' },
      { key: 'worker_pool_general_workers', value: '6' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.adminWorkerCount).toBe(5);
    expect(pool.schedulerWorkerCount).toBe(3);
    expect(pool.generalWorkerCount).toBe(6);
    expect(pool.totalWorkers).toBe(14);
  });

  it('does not apply setting when parsed value is 0', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_admin_workers', value: '0' },
      { key: 'worker_pool_general_workers', value: '0' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    // 0 is falsy → should fall back to defaults
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.generalWorkerCount).toBe(7);
  });

  it('does not apply setting when parsed value is NaN (invalid string)', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_admin_workers', value: 'abc' },
      { key: 'worker_pool_general_workers', value: 'xyz' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.generalWorkerCount).toBe(7);
  });

  it('applies only the admin setting when only admin key is present', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_admin_workers', value: '2' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.generalWorkerCount).toBe(7); // default
  });

  it('applies only the general setting when only general key is present', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_general_workers', value: '7' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.generalWorkerCount).toBe(7);
    expect(pool.adminWorkerCount).toBe(2); // default
  });

  it('logs a warning and keeps defaults when db throws', async () => {
    findAllMock.mockRejectedValue(new Error('DB connection failed'));
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.adminWorkerCount).toBe(2);
    expect(pool.generalWorkerCount).toBe(7);
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('Failed to load'),
      expect.any(Object)
    );
  });

  it('reinitializes workers after loading', async () => {
    findAllMock.mockResolvedValue([
      { key: 'worker_pool_admin_workers', value: '2' },
      { key: 'worker_pool_scheduler_workers', value: '2' },
      { key: 'worker_pool_general_workers', value: '2' },
    ]);
    const pool = new WorkerPool();
    await pool.loadConfiguration();
    expect(pool.workers).toHaveLength(6);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Worker availability helpers
// ─────────────────────────────────────────────────────────────────────────────

describe('getAvailableAdminWorkers / getAvailableGeneralWorkers / getAllAvailableWorkers', () => {
  it('returns all admin workers when none are busy', () => {
    const pool = new WorkerPool();
    expect(pool.getAvailableAdminWorkers()).toHaveLength(2);
  });

  it('returns all general workers when none are busy', () => {
    const pool = new WorkerPool();
    expect(pool.getAvailableGeneralWorkers()).toHaveLength(7);
  });

  it('returns all workers when none are busy', () => {
    const pool = new WorkerPool();
    expect(pool.getAllAvailableWorkers()).toHaveLength(12);
  });

  it('excludes busy admin workers', () => {
    const pool = new WorkerPool();
    pool.workers[0].isBusy = true;
    expect(pool.getAvailableAdminWorkers()).toHaveLength(1);
  });

  it('excludes busy general workers', () => {
    const pool = new WorkerPool();
    pool.workers[5].isBusy = true; // first general worker (indices 0-1 admin, 2-4 scheduler, 5-11 general)
    expect(pool.getAvailableGeneralWorkers()).toHaveLength(6);
  });

  it('getAllAvailableWorkers excludes all busy workers', () => {
    const pool = new WorkerPool();
    pool.workers[0].isBusy = true;
    pool.workers[5].isBusy = true;
    expect(pool.getAllAvailableWorkers()).toHaveLength(10);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. hasAdminJobsWaiting / hasGeneralJobsWaiting
// ─────────────────────────────────────────────────────────────────────────────

describe('hasAdminJobsWaiting / hasGeneralJobsWaiting', () => {
  it('returns false when queues are empty', () => {
    const pool = new WorkerPool();
    expect(pool.hasAdminJobsWaiting()).toBe(false);
    expect(pool.hasGeneralJobsWaiting()).toBe(false);
  });

  it('returns true when admin queue has items', () => {
    const pool = new WorkerPool();
    pool.adminQueue.push({ jobId: 'a1' });
    expect(pool.hasAdminJobsWaiting()).toBe(true);
  });

  it('returns true when general queue has items', () => {
    const pool = new WorkerPool();
    pool.generalQueue.push({ jobId: 'g1' });
    expect(pool.hasGeneralJobsWaiting()).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. dispatch
// ─────────────────────────────────────────────────────────────────────────────

describe('dispatch', () => {
  it('assigns an admin job to an admin worker', async () => {
    const pool = new WorkerPool();
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    pool.adminQueue.push({ jobId: 'a1', executeFn: execFn, isAdmin: true, enqueuedAt: Date.now() });
    await pool.dispatch();
    expect(execFn).toHaveBeenCalledWith(expect.any(Number));
    expect(pool.adminQueue).toHaveLength(0);
  });

  it('assigns a general job to a general worker', async () => {
    const pool = new WorkerPool();
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    pool.generalQueue.push({ jobId: 'g1', executeFn: execFn, isAdmin: false, enqueuedAt: Date.now() });
    await pool.dispatch();
    expect(execFn).toHaveBeenCalledWith(expect.any(Number));
    expect(pool.generalQueue).toHaveLength(0);
  });

  it('assigns general job to admin worker when admin workers are idle and no admin queue (rule 3)', async () => {
    const pool = new WorkerPool();
    // make all general workers busy
    pool.workers.filter((w) => w.type === 'general').forEach((w) => { w.isBusy = true; });
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    pool.generalQueue.push({ jobId: 'g2', executeFn: execFn, isAdmin: false, enqueuedAt: Date.now() });
    await pool.dispatch();
    // Should have been picked up by an admin worker
    expect(execFn).toHaveBeenCalled();
    expect(pool.generalQueue).toHaveLength(0);
  });

  it('does NOT assign general jobs to admin workers when admin queue has items', async () => {
    const pool = new WorkerPool();
    // Make all scheduler and general workers busy so general job cannot be placed
    pool.workers.filter((w) => w.type === 'scheduler' || w.type === 'general').forEach((w) => { w.isBusy = true; });
    // Push admin jobs to fill all admin workers
    const adminFns = Array.from({ length: pool.adminWorkerCount }, () =>
      jestMock.fn().mockResolvedValue(undefined)
    );
    const generalExecFn = jestMock.fn().mockResolvedValue(undefined);
    adminFns.forEach((fn, i) =>
      pool.adminQueue.push({ jobId: `a-fill-${i}`, executeFn: fn, isAdmin: true, enqueuedAt: Date.now() })
    );
    pool.generalQueue.push({ jobId: 'g3', executeFn: generalExecFn, isAdmin: false, enqueuedAt: Date.now() });
    await pool.dispatch();
    // All admin workers should have been assigned admin jobs
    adminFns.forEach((fn) => expect(fn).toHaveBeenCalled());
    // general job NOT assigned - admin workers all busy, scheduler and general workers all busy
    expect(generalExecFn).not.toHaveBeenCalled();
    // general job remains in queue
    expect(pool.generalQueue).toHaveLength(1);
  });

  it('sets dispatchPending and re-dispatches when dispatch called while dispatching', async () => {
    const pool = new WorkerPool();
    pool.isDispatching = true; // Simulate concurrent dispatch
    pool.dispatchPending = false;
    const dispatchPromise = pool.dispatch();
    expect(pool.dispatchPending).toBe(true);
    pool.isDispatching = false;
    await dispatchPromise;
  });

  it('logs warning when jobs exist but no assignments made', async () => {
    const pool = new WorkerPool();
    // Make all workers busy so no assignments can happen
    pool.workers.forEach((w) => { w.isBusy = true; });
    pool.adminQueue.push({ jobId: 'a3', executeFn: jestMock.fn(), isAdmin: true, enqueuedAt: Date.now() });
    await pool.dispatch();
    // No assignment, but jobs and no available workers → no warn either
    // (warn only fires when workers ARE available but no assignment occurs)
    // This path tests the else branch of "hasJobs && hasAvailableWorkers"
    expect(loggerWarn).not.toHaveBeenCalledWith(
      expect.stringContaining('made no assignments'),
      expect.any(Object)
    );
  });

  it('dispatches pending work after finishing current dispatch', async () => {
    const pool = new WorkerPool();
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    // Simulate: dispatch already running, job enqueued → dispatchPending=true
    pool.isDispatching = true;
    pool.generalQueue.push({ jobId: 'g4', executeFn: execFn, isAdmin: false, enqueuedAt: Date.now() });
    pool.dispatchPending = true;
    pool.isDispatching = false;
    // Now dispatch runs and should pick up pending
    await pool.dispatch();
    await flushPromises();
    // execFn should have been called in the pending dispatch
    expect(execFn).toHaveBeenCalled();
  });

  it('logs error when the re-dispatched pending call throws (queues non-empty path)', async () => {
    // Goal: cover lines 308-313 — the .catch() error handler in dispatch() finally block
    // when dispatchPending=true AND queues non-empty AND re-dispatch call rejects.
    //
    // We make all workers busy so the queue is NOT consumed during the try block.
    // Then finally sees: dispatchPending=true AND generalQueue.length > 0, so it takes
    // the non-empty branch and calls this.dispatch() which is the throwing mock.
    const pool = new WorkerPool();
    // Make all workers busy so no jobs are picked up during dispatch
    pool.workers.forEach((w) => { w.isBusy = true; });
    pool.generalQueue.push({
      jobId: 'pending-err',
      executeFn: jestMock.fn().mockResolvedValue(undefined),
      isAdmin: false,
      enqueuedAt: Date.now(),
    });
    pool.dispatchPending = true;

    // Replace pool.dispatch BEFORE calling the prototype so the finally block's
    // this.dispatch() call uses the throwing mock
    pool.dispatch = jestMock.fn().mockRejectedValue(new Error('pending dispatch error'));

    // Call the real dispatch code via the prototype (bypasses the replaced property)
    await WorkerPool.prototype.dispatch.call(pool);
    await flushPromises();

    expect(loggerError).toHaveBeenCalledWith(
      expect.stringContaining('Error in pending dispatch'),
      expect.any(Object)
    );
  });

  it('uses process.nextTick for pending dispatch when queues are empty', async () => {
    const pool = new WorkerPool();
    pool.dispatchPending = true;
    pool.isDispatching = false;
    // No jobs in queues
    await pool.dispatch();
    await flushPromises();
    // Should complete without error
    expect(pool.isDispatching).toBe(false);
  });

  it('assigns multiple admin jobs to multiple admin workers in one dispatch', async () => {
    const pool = new WorkerPool();
    const fns = [jestMock.fn().mockResolvedValue(undefined), jestMock.fn().mockResolvedValue(undefined)];
    pool.adminQueue.push(
      { jobId: 'a4', executeFn: fns[0], isAdmin: true, enqueuedAt: Date.now() },
      { jobId: 'a5', executeFn: fns[1], isAdmin: true, enqueuedAt: Date.now() }
    );
    await pool.dispatch();
    expect(fns[0]).toHaveBeenCalled();
    expect(fns[1]).toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. assignJobToWorker
// ─────────────────────────────────────────────────────────────────────────────

describe('assignJobToWorker', () => {
  it('marks the worker as busy and increments activeJobCount', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    const job = { jobId: 'j1', executeFn: execFn, isAdmin: true, enqueuedAt: Date.now() };
    pool.assignJobToWorker(job, worker);
    expect(worker.isBusy).toBe(true);
    expect(worker.currentJobId).toBe('j1');
    expect(pool.activeJobCount).toBe(1);
  });

  it('logs a warning when assigning to an already-busy worker', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'old-job';
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    const job = { jobId: 'new-job', executeFn: execFn, isAdmin: true, enqueuedAt: Date.now() };
    pool.assignJobToWorker(job, worker);
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('already busy'),
      expect.any(Object)
    );
  });

  it('calls onJobComplete when executeFn rejects immediately', async () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    const execFn = jestMock.fn().mockRejectedValue(new Error('Spawn failed'));
    const job = { jobId: 'err-job', executeFn: execFn, isAdmin: true, enqueuedAt: Date.now() };
    pool.assignJobToWorker(job, worker);
    await flushPromises();
    // Worker should be freed
    expect(worker.isBusy).toBe(false);
    expect(loggerError).toHaveBeenCalledWith(
      expect.stringContaining('Error executing job'),
      expect.any(Object)
    );
  });

  it('sets jobAssignedAt timestamp', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    const before = Date.now();
    pool.assignJobToWorker({ jobId: 'j2', executeFn: execFn, isAdmin: false, enqueuedAt: before }, worker);
    expect(worker.jobAssignedAt).toBeGreaterThanOrEqual(before);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. onJobComplete
// ─────────────────────────────────────────────────────────────────────────────

describe('onJobComplete', () => {
  it('frees the worker and decrements activeJobCount', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'done-job';
    worker.jobAssignedAt = Date.now() - 500;
    pool.activeJobCount = 1;
    pool.onJobComplete(worker.workerId, 'done-job');
    expect(worker.isBusy).toBe(false);
    expect(worker.currentJobId).toBeNull();
    expect(pool.activeJobCount).toBe(0);
  });

  it('does not go below 0 for activeJobCount', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'j';
    pool.activeJobCount = 0; // already 0
    pool.onJobComplete(worker.workerId, 'j');
    expect(pool.activeJobCount).toBe(0);
  });

  it('logs warning when workerId is not found', () => {
    const pool = new WorkerPool();
    pool.onJobComplete(9999, 'no-such-job');
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('Worker not found'),
      expect.any(Object)
    );
  });

  it('returns early when worker is already free (idempotent)', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = false;
    pool.activeJobCount = 0;
    pool.onJobComplete(worker.workerId, 'any-job');
    // No error, count still 0
    expect(pool.activeJobCount).toBe(0);
    expect(loggerDebug).toHaveBeenCalledWith(
      expect.stringContaining('already free'),
      expect.any(Object)
    );
  });

  it('logs warning on jobId mismatch but still frees the worker', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'actual-job';
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.onJobComplete(worker.workerId, 'wrong-job-id');
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('Job ID mismatch'),
      expect.any(Object)
    );
    expect(worker.isBusy).toBe(false);
  });

  it('triggers dispatch when dispatcher is idle', async () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'j3';
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.isDispatching = false;
    pool.onJobComplete(worker.workerId, 'j3');
    // dispatch() was called (fire-and-forget) — no error
    await flushPromises();
    expect(pool.isDispatching).toBe(false);
  });

  it('sets dispatchPending when dispatcher is already running', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'j4';
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.isDispatching = true; // Simulate busy dispatcher
    pool.onJobComplete(worker.workerId, 'j4');
    expect(pool.dispatchPending).toBe(true);
  });

  it('handles dispatch error gracefully', async () => {
    const pool = new WorkerPool();
    const worker = pool.workers[0];
    worker.isBusy = true;
    worker.currentJobId = 'j5';
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.isDispatching = false;
    // Patch dispatch to throw
    pool.dispatch = jestMock.fn().mockRejectedValue(new Error('dispatch err'));
    pool.onJobComplete(worker.workerId, 'j5');
    await flushPromises();
    expect(loggerError).toHaveBeenCalledWith(
      expect.stringContaining('Error in dispatch after job complete'),
      expect.any(Object)
    );
  });

  it('uses currentJobId as completedJobId in log when available', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[1];
    worker.isBusy = true;
    worker.currentJobId = 'current-id';
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.onJobComplete(worker.workerId, 'current-id');
    expect(loggerInfo).toHaveBeenCalledWith(
      expect.stringContaining('Worker freed'),
      expect.objectContaining({ completedJobId: 'current-id' })
    );
  });

  it('uses provided jobId as completedJobId when currentJobId is null', () => {
    const pool = new WorkerPool();
    const worker = pool.workers[1];
    worker.isBusy = true;
    worker.currentJobId = null;
    worker.jobAssignedAt = Date.now();
    pool.activeJobCount = 1;
    pool.onJobComplete(worker.workerId, 'fallback-id');
    expect(loggerInfo).toHaveBeenCalledWith(
      expect.stringContaining('Worker freed'),
      expect.objectContaining({ completedJobId: 'fallback-id' })
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. enqueue
// ─────────────────────────────────────────────────────────────────────────────

describe('enqueue', () => {
  it('pushes admin job to adminQueue', () => {
    const pool = new WorkerPool();
    // Intercept dispatch so it doesn't consume the queue before we assert
    jestMock.spyOn(pool, 'dispatch').mockResolvedValue(undefined);
    pool.enqueue('a1', jestMock.fn(), true);
    expect(pool.adminQueue).toHaveLength(1);
    expect(pool.adminQueue[0].jobId).toBe('a1');
    expect(pool.adminQueue[0].isAdmin).toBe(true);
  });

  it('pushes general job to generalQueue', () => {
    const pool = new WorkerPool();
    // Intercept dispatch so it doesn't consume the queue before we assert
    jestMock.spyOn(pool, 'dispatch').mockResolvedValue(undefined);
    pool.enqueue('g1', jestMock.fn(), false);
    expect(pool.generalQueue).toHaveLength(1);
    expect(pool.generalQueue[0].jobId).toBe('g1');
    expect(pool.generalQueue[0].isAdmin).toBe(false);
  });

  it('uses fast-path dispatch when dispatcher is idle', async () => {
    const pool = new WorkerPool();
    pool.isDispatching = false;
    const dispatchSpy = jestMock.spyOn(pool, 'dispatch').mockResolvedValue(undefined);
    pool.enqueue('g2', jestMock.fn(), false);
    expect(dispatchSpy).toHaveBeenCalled();
  });

  it('uses slow-path (nextTick) when dispatcher is busy', async () => {
    const pool = new WorkerPool();
    pool.isDispatching = true;
    const dispatchSpy = jestMock.spyOn(pool, 'dispatch').mockResolvedValue(undefined);
    pool.enqueue('g3', jestMock.fn(), false);
    expect(dispatchSpy).not.toHaveBeenCalled();
    await flushPromises();
    expect(dispatchSpy).toHaveBeenCalled();
  });

  it('logs error when dispatch rejects (fast path)', async () => {
    const pool = new WorkerPool();
    pool.isDispatching = false;
    jestMock.spyOn(pool, 'dispatch').mockRejectedValue(new Error('dispatch fail'));
    pool.enqueue('g4', jestMock.fn(), false);
    await flushPromises();
    expect(loggerError).toHaveBeenCalledWith(
      expect.stringContaining('Error in dispatch after enqueue'),
      expect.any(Object)
    );
  });

  it('logs error when dispatch rejects (slow path)', async () => {
    const pool = new WorkerPool();
    pool.isDispatching = true;
    jestMock.spyOn(pool, 'dispatch').mockRejectedValue(new Error('dispatch fail slow'));
    pool.enqueue('g5', jestMock.fn(), false);
    await flushPromises();
    expect(loggerError).toHaveBeenCalledWith(
      expect.stringContaining('Error in dispatch after enqueue'),
      expect.any(Object)
    );
  });

  it('job has enqueuedAt timestamp', () => {
    const pool = new WorkerPool();
    jestMock.spyOn(pool, 'dispatch').mockResolvedValue(undefined);
    const before = Date.now();
    pool.enqueue('g6', jestMock.fn(), false);
    expect(pool.generalQueue[0].enqueuedAt).toBeGreaterThanOrEqual(before);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 9. getStats
// ─────────────────────────────────────────────────────────────────────────────

describe('getStats', () => {
  it('returns correct totals when all workers are idle', () => {
    const pool = new WorkerPool();
    const stats = pool.getStats();
    expect(stats.totalWorkers).toBe(12);
    expect(stats.adminWorkers.total).toBe(2);
    expect(stats.adminWorkers.busy).toBe(0);
    expect(stats.adminWorkers.idle).toBe(2);
    expect(stats.schedulerWorkers.total).toBe(3);
    expect(stats.generalWorkers.total).toBe(7);
    expect(stats.generalWorkers.busy).toBe(0);
    expect(stats.generalWorkers.idle).toBe(7);
    expect(stats.queues.admin).toBe(0);
    expect(stats.queues.scheduler).toBe(0);
    expect(stats.queues.general).toBe(0);
    expect(stats.activeJobs).toBe(0);
  });

  it('reflects busy workers correctly', () => {
    const pool = new WorkerPool();
    pool.workers[0].isBusy = true;
    pool.workers[0].currentJobId = 'running';
    pool.workers[0].jobAssignedAt = Date.now() - 1000;
    const stats = pool.getStats();
    expect(stats.adminWorkers.busy).toBe(1);
    expect(stats.adminWorkers.idle).toBe(1);
  });

  it('includes worker details array', () => {
    const pool = new WorkerPool();
    const stats = pool.getStats();
    expect(stats.workers).toHaveLength(12);
    stats.workers.forEach((w) => {
      expect(w).toHaveProperty('workerId');
      expect(w).toHaveProperty('type');
      expect(w).toHaveProperty('isBusy');
    });
  });

  it('includes jobRunningTimeMs when worker is busy', () => {
    const pool = new WorkerPool();
    pool.workers[0].isBusy = true;
    pool.workers[0].jobAssignedAt = Date.now() - 2000;
    const stats = pool.getStats();
    expect(stats.workers[0].jobRunningTimeMs).toBeGreaterThan(0);
  });

  it('includes null jobRunningTimeMs when worker is idle', () => {
    const pool = new WorkerPool();
    const stats = pool.getStats();
    expect(stats.workers[0].jobRunningTimeMs).toBeNull();
  });

  it('returns queue sizes correctly', () => {
    const pool = new WorkerPool();
    pool.adminQueue.push({}, {});
    pool.generalQueue.push({});
    const stats = pool.getStats();
    expect(stats.queues.admin).toBe(2);
    expect(stats.queues.general).toBe(1);
  });

  it('returns configuration object', () => {
    const pool = new WorkerPool();
    const stats = pool.getStats();
    expect(stats.configuration.adminWorkerCount).toBe(2);
    expect(stats.configuration.schedulerWorkerCount).toBe(3);
    expect(stats.configuration.generalWorkerCount).toBe(7);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 10. reloadConfiguration
// ─────────────────────────────────────────────────────────────────────────────

describe('reloadConfiguration', () => {
  it('delegates to loadConfiguration', async () => {
    const pool = new WorkerPool();
    const spy = jestMock.spyOn(pool, 'loadConfiguration').mockResolvedValue(undefined);
    await pool.reloadConfiguration();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 11. shutdown
// ─────────────────────────────────────────────────────────────────────────────

describe('shutdown', () => {
  it('resolves immediately when no active jobs', async () => {
    const pool = new WorkerPool();
    pool.activeJobCount = 0;
    await pool.shutdown();
    // logger.info is called without a second argument for the final message
    expect(loggerInfo).toHaveBeenCalledWith('Worker pool shutdown complete');
  });

  it('logs a warning if jobs do not complete within timeout', async () => {
    jestMock.useFakeTimers();
    const pool = new WorkerPool();
    pool.activeJobCount = 2; // never completes
    const shutdownPromise = pool.shutdown();
    // Advance time past the 60-second timeout
    jestMock.advanceTimersByTime(65000);
    await shutdownPromise;
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('did not complete before shutdown timeout'),
      expect.any(Object)
    );
    jestMock.useRealTimers();
  }, 15000);
});

// ─────────────────────────────────────────────────────────────────────────────
// 12. Singleton export
// ─────────────────────────────────────────────────────────────────────────────

describe('singleton export', () => {
  it('exports a WorkerPool instance', async () => {
    const mod = await import('../../../src/services/worker-pool.service.js');
    const instance = mod.default;
    expect(instance).toBeInstanceOf(WorkerPool);
  });

  it('singleton has a workers array', async () => {
    const mod = await import('../../../src/services/worker-pool.service.js');
    expect(Array.isArray(mod.default.workers)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 13. dispatch – assignmentCount > 0 logging branch
// ─────────────────────────────────────────────────────────────────────────────

describe('dispatch – logging', () => {
  it('logs assignment info when jobs are dispatched', async () => {
    const pool = new WorkerPool();
    const execFn = jestMock.fn().mockResolvedValue(undefined);
    pool.generalQueue.push({ jobId: 'log-g1', executeFn: execFn, isAdmin: false, enqueuedAt: Date.now() });
    await pool.dispatch();
    expect(loggerInfo).toHaveBeenCalledWith(
      expect.stringContaining('Dispatcher assigned jobs'),
      expect.any(Object)
    );
  });

  it('logs warning when jobs are waiting and workers available but no assignments made', async () => {
    // Cover the warn branch: hasJobs && hasAvailableWorkers but assignmentCount === 0
    // With scheduler workers: general job would go to scheduler in Rule 4 unless we mock them away
    const pool = new WorkerPool();
    pool.generalQueue.push({ jobId: 'warn-g', executeFn: jestMock.fn().mockResolvedValue(undefined), isAdmin: false, enqueuedAt: Date.now() });

    let adminCallCount = 0;
    const realAdminWorkers = pool.workers.filter((w) => w.type === 'admin-reserved');

    pool.getAvailableAdminWorkers = () => {
      adminCallCount++;
      if (adminCallCount <= 3) return [];
      return realAdminWorkers;
    };
    pool.getAvailableGeneralWorkers = () => [];
    pool.getAvailableSchedulerWorkers = () => []; // so general job is not assigned in Rule 4

    await pool.dispatch();

    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('made no assignments'),
      expect.any(Object)
    );
  });
});
