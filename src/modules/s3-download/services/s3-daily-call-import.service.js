/**
 * S3 → gbq_daily_call_detail_report and optional daily_call_report_gbq_sync import.
 *
 * Primary path: S3 stream → PostgreSQL COPY (pg-copy-streams) - pipes S3 directly into COPY.
 *   Fast, low memory, works with any Postgres.
 *
 * Fallback: aws_s3 extension (RDS/Aurora) or stream + batch insert.
 *
 * Writes to:
 *   1. gg_india_sfe.gbq_daily_call_detail_report (primary)
 *   2. gg_india_sfe.daily_call_report_gbq_sync (when syncToDailyCallReportGbqSync=true)
 */
import { parse } from 'csv-parse';
import { Readable, PassThrough } from 'stream';
import { pipeline } from 'stream/promises';
import { Pool } from 'pg';
import pgCopyStreams from 'pg-copy-streams';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import { isS3Configured, getObject, listAllObjectKeysWithPrefix } from './s3.service.js';
import config from '../../../config/database.js';

import { parentPort, Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { cpus } from 'os';
import workerPool from '../../../services/worker-pool.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const S3_IMPORT_WORKER_PATH = join(__dirname, '../../../workers/s3-import.worker.js');

const isWorkerContext = (typeof parentPort !== 'undefined' && parentPort != null) || false;

/** Lazy pg Pool for COPY stream (uses same config as Sequelize). */
let _pgPool = null;
function getPgPool() {
  if (!_pgPool) {
    const envKey = process.env.NODE_ENV || 'development';
    const cfg = config[envKey] || config.development;
    // Workers use minimal pool (1–2 connections) to avoid exhausting DB connections
    const poolMax = isWorkerContext ? 2 : 20;
    _pgPool = new Pool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.username,
      password: cfg.password,
      database: cfg.database,
      ssl: cfg.dialectOptions?.ssl || false,
      max: poolMax,
    });
  }
  return _pgPool;
}

/**
 * Import one S3 file via S3 stream → PostgreSQL COPY (pg-copy-streams).
 * Pipes S3 Body directly into COPY FROM STDIN - fast, low memory.
 */
async function importViaCopyStream(schema, table, key, requestId) {
  const { Body } = await getObject(key);
  const s3Stream = Body instanceof Readable ? Body : Readable.from(Body);
  const copyCmd = `COPY "${schema}"."${table}" FROM STDIN WITH (FORMAT csv, HEADER true)`;
  const pool = getPgPool();
  const client = await pool.connect();
  try {
    const copyStream = client.query(pgCopyStreams.from(copyCmd));
    await new Promise((resolve, reject) => {
      copyStream.on('finish', () => resolve());
      copyStream.on('error', reject);
      s3Stream.on('error', reject);
      s3Stream.pipe(copyStream);
    });
    const rowsImported = copyStream.rowCount ?? 0;
    logger.info('[S3 Import] COPY stream completed', { requestId, fileKey: key, rowsImported });
    return rowsImported;
  } finally {
    client.release();
  }
}

/**
 * Export for S3 import worker: import one file via COPY stream.
 * @param {{ schema: string, table: string, key: string, requestId?: string|null }}
 * @returns {Promise<number>} rows imported
 */
export async function runSingleFileCopyImport({ schema, table, key, requestId = null }) {
  return importViaCopyStream(schema, table, key, requestId);
}

/**
 * Sync gbq_daily_call_detail_report → daily_call_report_gbq_sync after native COPY.
 * Uses INSERT...SELECT for bulk copy (fast, no Node.js memory).
 */
async function syncToDailyCallReportGbqSyncAfterNativeImport(sequelize, schema, requestId) {
  const syncTable = 'daily_call_report_gbq_sync';
  const sourceTable = 'gbq_daily_call_detail_report';
  const commonCols = [
    'EMPLOYEE_CD',
    'EMPLOYEE_NAME',
    'EMPLOYEE_NAME_DESC',
    'EMP_POSITION_CODE',
    'EMP_POSITION',
    'EMP_HQ_ID',
    'DIVISION_CODE',
    'EMP_DIVISION',
    'div_code',
    'ASM_EMP_CODE',
    'ASM_EMP_NAME',
    'ASM_EMP_NAME_1',
    'ASM_ALIGNMENT_ID',
    'ASM_ALIGNMENT_NAME',
    'RSM_EMP_CODE',
    'RSM_EMP_NAME',
    'RSM_EMP_NAME_1',
    'RSM_ALIGNMENT_ID',
    'RSM_ALIGNMENT_NAME',
    'SM_EMP_CODE',
    'SM_EMP_NAME',
    'SM_EMP_NAME_1',
    'SM_ALIGNMENT_ID',
    'SM_ALIGNMENT_NAME',
    'NSM_ALIGNMENT_ID',
    'DH_ALIGNMENT_ID',
    'VH_ALIGNMENT_ID',
    'TIME_KEY',
    'TIME_KEY_DESC',
    'TIME_id',
    'TIME_DESC',
    'EMP_HQ_NAME',
    'DRL_CUSTOMER_OCE_ID',
    'CEGEDIM_CUSTOMER_ID',
    'DOCTOR_NAME',
    'DOCTOR_NAME_DESC',
    'SPECIALITY_DESC',
    'CLASSIFICATION_TYPE',
    'DOCTOR_SEGMENT',
    'DOCTOR_TAGGING',
    'CUSTOMER_TYPE',
    'DOCTOR_CATEGORY',
    'CALL_SUBMIT_DATE',
    'EVENT_DATE',
    'CALL_EVENT_TIME',
    'CALL_EVENT_TIME_CATEGORY',
    'CALL_EVENT_TIME_CATEGORY_DESC',
    'CALL_EVENT_TIME_SLOT',
    'CEGEDIM_EVENT_ID',
    'SOURCE',
    'JCC_FLG',
    'JCC_NAME_ASM',
    'JCC_NAME_RSM',
    'JCC_NAME_SM',
    'JCC_NAME_NSM',
    'JCC_NAME_DH',
    'JCC_NAME_VH',
    'TIME_id_1',
    'TIME_DESC_1',
    'E_DETAIL_FLG',
    'E_DETAIL_FLG_desc',
    'SUPER_CORE_PLUS_FLAG',
    'SUPER_CORE_FLAG',
    'DIGICX_FLAG',
    'MEDVOL_FLAG',
    'PV_ADDITION_FLAG',
    'PV_FREQUENCY_FLAG',
    'DIV_SUPER_CORE_FLAG',
    'DIV_SUPER_CORE_STAR_FLAG',
    'DSC_REGAIN_FLAG',
    'SOG_FLAG',
    'SOG_HVI_FLAG',
    'READY_KARE_FLAG',
    'ASM_FOCUSED_FLAG',
    'RSM_FOCUSED_FLAG',
    'ASM_TOP_50_FLAG',
    'RSM_TOP_50_FLAG',
    'TM_TOP_30_FLAG',
    'CRM_DOC_FLAG',
    'POB_VALUE',
    'POB_UNITS',
    'POB_ORDERS',
  ].filter((c) => !['created_at', 'updated_at'].includes(c));
  const cols = commonCols.map((c) => `"${c}"`).join(', ');
  const dateCols = new Set(['TIME_KEY', 'TIME_id', 'TIME_id_1', 'CALL_SUBMIT_DATE', 'EVENT_DATE']);
  const colsWithCast = commonCols
    .map((c) => (dateCols.has(c) ? `s."${c}"::TEXT` : `s."${c}"`))
    .join(', ');
  const now = new Date().toISOString();
  const sql = `
    INSERT INTO "${schema}"."${syncTable}" (${cols}, created_at, updated_at)
    SELECT ${colsWithCast}, :now::timestamptz, :now::timestamptz
    FROM "${schema}"."${sourceTable}" s
    WHERE NOT EXISTS (
      SELECT 1 FROM "${schema}"."${syncTable}" t
      WHERE t."EMPLOYEE_CD" = s."EMPLOYEE_CD"
        AND t."CEGEDIM_EVENT_ID" = s."CEGEDIM_EVENT_ID"
        AND t."EVENT_DATE"::date = s."EVENT_DATE"
    )
  `;
  await sequelize.query(sql, {
    replacements: { now },
    raw: true,
  });
  logger.info('[S3 Import] Sync to daily_call_report_gbq_sync completed', { requestId });
}

/** Rows per bulk insert; smaller = lower heap per batch (tune if OOM). */
const DEFAULT_BATCH_SIZE = 1000;
/** Max batch size cap to prevent oversized allocations. */
const MAX_BATCH_SIZE = 5000;
/** Stream buffer (bytes) between S3 and CSV parser; limits in-flight bytes. */
const STREAM_HIGH_WATER_MARK = 64 * 1024;
/** Parser row buffer (object mode); limits parsed rows held before consumer reads. */
const PARSER_HIGH_WATER_MARK = 256;
const DATE_COLUMNS = new Set([
  'TIME_KEY',
  'TIME_id',
  'CALL_SUBMIT_DATE',
  'EVENT_DATE',
  'TIME_id_1',
]);

/** Normalize CSV header for lookup: trim, lowercase, collapse spaces/underscores to single _. */
function normalizeHeaderForLookup(header) {
  if (header == null || typeof header !== 'string') return '';
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/** Lazy-built: model attribute set and normalized header -> model attr map. */
let _allowedAttrs = null;
let _headerToAttr = null;

/** Columns allowed for daily_call_report_gbq_sync (exclude dynamic/odd column names). */
function getSyncModelAllowedAttrs() {
  const SyncModel = db.DailyCallReportGbqSync;
  if (!SyncModel || !SyncModel.rawAttributes) return new Set();
  return new Set(
    Object.keys(SyncModel.rawAttributes).filter(
      (k) => !/^\d{4}-\d{2}-\d{2}\s/.test(k) && k !== 'id'
    )
  );
}

function getHeaderToAttrMap() {
  if (_headerToAttr != null) return _headerToAttr;
  const Model = db.DailyCallDetailReport;
  const attrs = Object.keys(Model.rawAttributes || {}).filter(
    (k) => k !== 'created_at' && k !== 'updated_at'
  );
  _allowedAttrs = new Set(attrs);
  const m = {};
  for (const attr of attrs) {
    m[attr.toLowerCase()] = attr;
    const normalized = normalizeHeaderForLookup(attr);
    if (normalized && !m[normalized]) m[normalized] = attr;
  }
  _headerToAttr = m;
  return m;
}

function getAllowedAttrs() {
  if (_allowedAttrs == null) getHeaderToAttrMap();
  return _allowedAttrs;
}

/**
 * Map CSV row to DB row: only model attributes, empty string -> null, parse dates.
 * Matches CSV columns by exact key, lowercase key, and normalized key (spaces/underscores).
 */
function mapCsvRowToDb(row) {
  const headerToAttr = getHeaderToAttrMap();
  const allowedAttrs = getAllowedAttrs();
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    const rawKey = key?.trim ? key.trim() : key;
    if (rawKey === '' || rawKey === undefined) continue;
    const modelAttr =
      headerToAttr[rawKey.toLowerCase()] ??
      headerToAttr[normalizeHeaderForLookup(rawKey)] ??
      (allowedAttrs.has(rawKey) ? rawKey : null);
    if (!modelAttr) continue;
    if (value === '' || value === undefined || (typeof value === 'string' && value.trim() === '')) {
      out[modelAttr] = null;
      continue;
    }
    if (DATE_COLUMNS.has(modelAttr)) {
      const d = new Date(value);
      out[modelAttr] = Number.isNaN(d.getTime()) ? null : d;
    } else {
      out[modelAttr] = value;
    }
  }
  return out;
}

/**
 * Filter row to only keys allowed by the sync model (daily_call_report_gbq_sync) and set timestamps.
 */
function filterRowForSyncModel(row, syncAllowed) {
  const out = {};
  for (const k of Object.keys(row)) {
    if (syncAllowed.has(k)) out[k] = row[k];
  }
  const now = new Date();
  if (syncAllowed.has('created_at')) out.created_at = out.created_at || now;
  if (syncAllowed.has('updated_at')) out.updated_at = out.updated_at || now;
  return out;
}

/**
 * Update job log progress (increment total_records_inserted and/or files_processed).
 * @param {number} jobLogId
 * @param {{ recordsDelta?: number, filesDelta?: number }}
 */
async function updateJobLogProgress(jobLogId, { recordsDelta = 0, filesDelta = 0 }) {
  if (!jobLogId || (recordsDelta === 0 && filesDelta === 0)) return;
  const LogModel = db.ImportDailyCallDetailJobLogsUsingWorker;
  if (!LogModel) return;
  const { sequelize } = db;
  const updates = {};
  if (recordsDelta)
    updates.total_records_inserted = sequelize.literal(
      `total_records_inserted + ${Number(recordsDelta)}`
    );
  if (filesDelta)
    updates.files_processed = sequelize.literal(`files_processed + ${Number(filesDelta)}`);
  if (Object.keys(updates).length > 0) {
    await LogModel.update(updates, { where: { id: jobLogId } });
  }
}

/**
 * Flush accumulated rows: insert into gbq_daily_call_detail_report, commit; optionally into daily_call_report_gbq_sync, commit.
 * Each table gets its own transaction so data is committed directly. One batch in memory.
 */
async function flushBatchToDb(
  rows,
  sequelize,
  Model,
  key,
  batchNumber,
  requestId,
  syncToDailyCallReportGbqSync,
  jobLogId = null
) {
  if (rows.length === 0) return 0;
  const mapped = rows.map(mapCsvRowToDb).filter((r) => Object.keys(r).length > 0);
  if (mapped.length === 0) return 0;

  const t = await sequelize.transaction();
  try {
    await Model.bulkCreate(mapped, {
      transaction: t,
      validate: false,
    });
    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }

  if (syncToDailyCallReportGbqSync) {
    const SyncModel = db.DailyCallReportGbqSync;
    const syncAllowed = getSyncModelAllowedAttrs();
    const syncRows = mapped
      .map((r) => filterRowForSyncModel(r, syncAllowed))
      .filter((r) => Object.keys(r).length > 0);
    if (syncRows.length > 0) {
      const t2 = await sequelize.transaction();
      try {
        await SyncModel.bulkCreate(syncRows, {
          transaction: t2,
          validate: false,
        });
        await t2.commit();
      } catch (err) {
        await t2.rollback();
        logger.error('[S3 Import] daily_call_report_gbq_sync batch insert failed', {
          requestId,
          fileKey: key,
          batchNumber,
          error: err.message,
        });
        throw err;
      }
    }
  }

  if (jobLogId) {
    await updateJobLogProgress(jobLogId, { recordsDelta: mapped.length });
  }

  logger.info('[S3 Import] Batch committed', {
    requestId,
    fileKey: key,
    batchNumber,
    batchRows: mapped.length,
    syncTable: syncToDailyCallReportGbqSync ? 'daily_call_report_gbq_sync' : undefined,
  });
  return mapped.length;
}

/**
 * Process one S3 key: stream CSV and insert in batches.
 * Inserts into gbq_daily_call_detail_report and optionally daily_call_report_gbq_sync.
 *
 * @param {string} key
 * @param {number} batchSize
 * @param {string|null} [requestId]
 * @param {boolean} [syncToDailyCallReportGbqSync=true]
 * @param {number|null} [jobLogId]
 * @returns {Promise<number>} rows inserted from this file
 */
async function streamCsvFromS3AndInsert(
  key,
  batchSize,
  requestId = null,
  syncToDailyCallReportGbqSync = true,
  jobLogId = null
) {
  const sequelize = db.DailyCallDetailReport.sequelize;
  const Model = db.DailyCallDetailReport;

  const { Body } = await getObject(key);
  const rawSource = Body instanceof Readable ? Body : Readable.from(Body);

  const limitedSource = new PassThrough({
    highWaterMark: STREAM_HIGH_WATER_MARK,
    objectMode: false,
  });

  const parser = parse({
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    highWaterMark: PARSER_HIGH_WATER_MARK,
  });

  let batch = [];
  let inserted = 0;
  let batchNumber = 0;
  let streamError = null;
  let firstRowLogged = false;

  const destroyStreams = () => {
    try {
      rawSource.destroy();
      limitedSource.destroy();
      parser.destroy();
    } catch (_) {
      /* ignore */
    }
  };

  const onStreamError = (err) => {
    if (!streamError) streamError = err;
    destroyStreams();
  };

  rawSource.once('error', onStreamError);
  limitedSource.once('error', onStreamError);
  parser.once('error', onStreamError);

  const pipelinePromise = pipeline(rawSource, limitedSource).catch((err) => {
    onStreamError(err);
  });

  limitedSource.pipe(parser);

  try {
    for await (const row of parser) {
      if (streamError) throw streamError;
      if (!firstRowLogged && row && typeof row === 'object') {
        firstRowLogged = true;
        const csvKeys = Object.keys(row);
        const mapped = mapCsvRowToDb(row);
        const mappedCount = Object.keys(mapped).length;
        logger.info('[S3 Import] First row column mapping', {
          requestId,
          fileKey: key,
          csvColumns: csvKeys.slice(0, 20),
          csvColumnCount: csvKeys.length,
          mappedColumnCount: mappedCount,
          modelColumnCount: getAllowedAttrs().size,
        });
        if (mappedCount === 0) {
          logger.warn('[S3 Import] No CSV columns matched model; check header names', {
            requestId,
            fileKey: key,
            sampleCsvHeaders: csvKeys.slice(0, 15),
          });
        }
      }
      batch.push(row);
      if (batch.length >= batchSize) {
        const n = await flushBatchToDb(
          batch,
          sequelize,
          Model,
          key,
          batchNumber + 1,
          requestId,
          syncToDailyCallReportGbqSync,
          jobLogId
        );
        batch = [];
        inserted += n;
        batchNumber += 1;
      }
    }
    if (streamError) throw streamError;
    const n = await flushBatchToDb(
      batch,
      sequelize,
      Model,
      key,
      batchNumber + 1,
      requestId,
      syncToDailyCallReportGbqSync,
      jobLogId
    );
    inserted += n;
    if (jobLogId) {
      await updateJobLogProgress(jobLogId, { filesDelta: 1 });
    }
    return inserted;
  } finally {
    destroyStreams();
    await pipelinePromise.catch(() => {});
  }
}

/**
 * Run single file import in a worker thread.
 * @returns {Promise<number>} rows imported
 */
function runFileImportInWorker({ fileKey, schema, table, requestId, workerId, jobId }) {
  return new Promise((resolve, reject) => {
    let completed = false;
    const finish = (fn) => {
      if (completed) return;
      completed = true;
      workerPool.onJobComplete(workerId, jobId);
      fn();
    };
    const worker = new Worker(S3_IMPORT_WORKER_PATH, {
      workerData: { fileKey, schema, table, requestId },
    });
    worker.on('message', (msg) => {
      worker.unref();
      if (msg.success) {
        finish(() => resolve(msg.rowsImported ?? 0));
      } else {
        finish(() => reject(new Error(msg.error || 'Worker import failed')));
      }
    });
    worker.on('error', (err) => {
      worker.unref();
      finish(() => reject(err));
    });
    worker.on('exit', (code) => {
      if (code !== 0 && !completed) {
        finish(() => reject(new Error(`Worker exited with code ${code}`)));
      }
    });
  });
}

/**
 * Process keys in parallel with concurrency limit (no worker threads).
 */
async function importFilesDirectParallel(
  keys,
  schema,
  table,
  requestId,
  maxConcurrency,
  jobLogId = null
) {
  const limit = Math.min(maxConcurrency, keys.length, 12);
  const results = [];
  let idx = 0;
  async function runNext() {
    const i = idx++;
    if (i >= keys.length) return;
    const key = keys[i];
    const n = await importViaCopyStream(schema, table, key, requestId);
    results[i] = n;
    if (jobLogId) {
      await updateJobLogProgress(jobLogId, { recordsDelta: n, filesDelta: 1 });
    }
    logger.info('[S3 Import] COPY stream file processed', {
      requestId,
      fileKey: key,
      rowsImported: n,
    });
    await runNext();
  }
  const workers = Array.from({ length: limit }, () => runNext());
  await Promise.all(workers);
  return results.reduce((a, b) => a + b, 0);
}

/**
 * Create job log record at import start.
 */
async function createImportJobLog({
  requestId,
  totalFilesCount,
  truncateBeforeLoad,
  syncToDailyCallReportGbqSync,
  s3Prefix,
  useWorkerPool,
  maxConcurrency,
  useAdminWorkers,
}) {
  const LogModel = db.ImportDailyCallDetailJobLogsUsingWorker;
  if (!LogModel) return null;
  const log = await LogModel.create({
    request_id: requestId,
    status: 'processing',
    job_started_at: new Date(),
    total_records_inserted: 0,
    files_processed: 0,
    total_files_count: totalFilesCount,
    truncate_before_load: truncateBeforeLoad,
    sync_to_daily_call_report_gbq_sync: syncToDailyCallReportGbqSync,
    s3_prefix: s3Prefix,
    use_worker_pool: useWorkerPool,
    max_concurrency: maxConcurrency,
    use_admin_workers: useAdminWorkers,
  });
  return log.id;
}

/**
 * Finalize job log on completion or failure.
 */
async function finalizeImportJobLog(jobLogId, { status, errorMessage = null }) {
  if (!jobLogId) return;
  const LogModel = db.ImportDailyCallDetailJobLogsUsingWorker;
  if (!LogModel) return;
  await LogModel.update(
    {
      status,
      job_ended_at: new Date(),
      ...(errorMessage ? { error_message: errorMessage } : {}),
    },
    { where: { id: jobLogId } }
  );
}

/**
 * Import via S3 stream → PostgreSQL COPY (pg-copy-streams).
 * Pipes each S3 file directly into COPY – fast, low memory, works everywhere.
 * Uses worker pool for parallel import when useWorkerPool=true (default).
 */
async function importViaCopyStreamPath({
  truncateBeforeLoad,
  syncToDailyCallReportGbqSync,
  schema,
  table,
  sequelize,
  prefix,
  requestId,
  useWorkerPool = true,
  maxConcurrency = Math.min(8, cpus().length),
  useAdminWorkers = false,
}) {
  if (truncateBeforeLoad) {
    await sequelize.query(`TRUNCATE TABLE "${schema}"."${table}" RESTART IDENTITY`, { raw: true });
    if (syncToDailyCallReportGbqSync) {
      await sequelize.query(
        `TRUNCATE TABLE "${schema}"."daily_call_report_gbq_sync" RESTART IDENTITY`,
        { raw: true }
      );
    }
  }

  const keys = await listAllObjectKeysWithPrefix({ prefix });
  if (keys.length === 0) {
    return { success: true, filesProcessed: 0, totalRowsInserted: 0, copyStream: true };
  }

  const jobLogId = await createImportJobLog({
    requestId,
    totalFilesCount: keys.length,
    truncateBeforeLoad,
    syncToDailyCallReportGbqSync,
    s3Prefix: prefix,
    useWorkerPool,
    maxConcurrency,
    useAdminWorkers,
  });

  let totalRowsInserted = 0;

  try {
    if (useWorkerPool) {
      const poolStats = workerPool.getStats();
      const availableWorkers =
        poolStats.generalWorkers.idle + (useAdminWorkers ? poolStats.adminWorkers.idle : 0);
      logger.info('[S3 Import] Parallel import via worker pool', {
        requestId,
        fileCount: keys.length,
        useAdminWorkers,
        poolStats: {
          total: poolStats.totalWorkers,
          generalIdle: poolStats.generalWorkers.idle,
          adminIdle: poolStats.adminWorkers.idle,
        },
      });

      const promises = keys.map((fileKey) => {
        return new Promise((resolve, reject) => {
          const jobId = `s3-import-${fileKey.replace(/[/\\]/g, '_')}-${Date.now()}`;
          const executeFn = async (assignedWorkerId) => {
            try {
              const rows = await runFileImportInWorker({
                fileKey,
                schema,
                table,
                requestId,
                workerId: assignedWorkerId,
                jobId,
              });
              if (jobLogId) {
                await updateJobLogProgress(jobLogId, {
                  recordsDelta: rows,
                  filesDelta: 1,
                });
              }
              resolve(rows);
            } catch (err) {
              reject(err);
            }
          };
          workerPool.enqueue(jobId, executeFn, useAdminWorkers);
        });
      });

      const settled = await Promise.allSettled(promises);
      for (let i = 0; i < settled.length; i++) {
        const r = settled[i];
        if (r.status === 'fulfilled') {
          totalRowsInserted += r.value;
        } else {
          logger.error('[S3 Import] Worker failed for file', {
            requestId,
            fileKey: keys[i],
            error: r.reason?.message,
          });
          throw r.reason;
        }
      }
    } else {
      logger.info('[S3 Import] Direct parallel import (no worker pool)', {
        requestId,
        fileCount: keys.length,
        maxConcurrency,
      });
      totalRowsInserted = await importFilesDirectParallel(
        keys,
        schema,
        table,
        requestId,
        maxConcurrency,
        jobLogId
      );
    }

    if (syncToDailyCallReportGbqSync) {
      await syncToDailyCallReportGbqSyncAfterNativeImport(sequelize, schema, requestId);
    }

    await finalizeImportJobLog(jobLogId, { status: 'completed' });

    return {
      success: true,
      filesProcessed: keys.length,
      totalRowsInserted,
      copyStream: true,
      jobLogId,
    };
  } catch (err) {
    await finalizeImportJobLog(jobLogId, {
      status: 'failed',
      errorMessage: err?.message || String(err),
    });
    throw err;
  }
}

/**
 * Import all S3 files with prefix ASTRA_GENIE_CALL_DETAIL into gbq_daily_call_detail_report.
 * Primary: S3 stream → PostgreSQL COPY (pg-copy-streams). Fallback: stream+batch.
 *
 * @param {Object} options
 * @param {boolean} [options.truncateBeforeLoad=false] - If true, truncate tables before import
 * @param {number} [options.batchSize=1000] - Rows per bulk insert (streaming fallback only)
 * @param {string|null} [options.requestId] - Request ID for log correlation
 * @param {boolean} [options.syncToDailyCallReportGbqSync=true] - Also insert into daily_call_report_gbq_sync
 * @param {boolean} [options.useWorkerPool=true] - Use worker pool for parallel import
 * @param {number} [options.maxConcurrency=8] - Max concurrent files when useWorkerPool=false
 * @param {boolean} [options.useAdminWorkers=false] - Use admin workers for faster processing
 * @returns {Promise<{ success: boolean, filesProcessed: number, totalRowsInserted: number, error?: string }>}
 */
export async function importDailyCallDetailFromS3({
  truncateBeforeLoad = false,
  batchSize = DEFAULT_BATCH_SIZE,
  requestId = null,
  syncToDailyCallReportGbqSync = true,
  useWorkerPool = true,
  maxConcurrency = Math.min(8, cpus().length),
  useAdminWorkers = false,
} = {}) {
  if (!isS3Configured()) {
    return {
      success: false,
      filesProcessed: 0,
      totalRowsInserted: 0,
      error: 'S3 is not configured',
    };
  }

  const effectiveBatchSize = Math.min(
    Math.max(1, Number(batchSize) || DEFAULT_BATCH_SIZE),
    MAX_BATCH_SIZE
  );
  const prefix = env.S3_DAILY_CALL_DETAIL_PREFIX || 'ASTRA_GENIE_CALL_DETAIL';

  const sequelize = db.DailyCallDetailReport.sequelize;
  const tableInfo = db.DailyCallDetailReport.getTableName();
  const schema =
    typeof tableInfo === 'object' && tableInfo?.schema ? tableInfo.schema : 'gg_india_sfe';
  const table =
    typeof tableInfo === 'object' && tableInfo?.tableName
      ? tableInfo.tableName
      : 'gbq_daily_call_detail_report';

  try {
    logger.info('[S3 Import] Using COPY stream (S3 → pg COPY)', { requestId });
    try {
      return await importViaCopyStreamPath({
        truncateBeforeLoad,
        syncToDailyCallReportGbqSync,
        schema,
        table,
        sequelize,
        prefix,
        requestId,
        useWorkerPool,
        maxConcurrency,
        useAdminWorkers,
      });
    } catch (copyErr) {
      logger.warn('[S3 Import] COPY stream failed, falling back to streaming', {
        requestId,
        error: copyErr.message,
      });
    }

    if (truncateBeforeLoad) {
      logger.info('[S3 Import] Truncating gbq_daily_call_detail_report before load', {
        requestId,
        schema,
        table,
      });
      await sequelize.query(`TRUNCATE TABLE "${schema}"."${table}" RESTART IDENTITY`, {
        raw: true,
      });
      if (syncToDailyCallReportGbqSync) {
        const syncTableInfo = db.DailyCallReportGbqSync.getTableName();
        const syncSchema =
          typeof syncTableInfo === 'object' && syncTableInfo?.schema
            ? syncTableInfo.schema
            : schema;
        const syncTable =
          typeof syncTableInfo === 'object' && syncTableInfo?.tableName
            ? syncTableInfo.tableName
            : 'daily_call_report_gbq_sync';
        logger.info('[S3 Import] Truncating daily_call_report_gbq_sync before load', {
          requestId,
          schema: syncSchema,
          table: syncTable,
        });
        await sequelize.query(`TRUNCATE TABLE "${syncSchema}"."${syncTable}" RESTART IDENTITY`, {
          raw: true,
        });
      }
      logger.info('[S3 Import] Truncate completed', { requestId });
    }

    const keys = await listAllObjectKeysWithPrefix({ prefix });
    if (keys.length === 0) {
      logger.info('[S3 Import] No files found with prefix', { requestId, prefix });
      return {
        success: true,
        filesProcessed: 0,
        totalRowsInserted: 0,
      };
    }

    const jobLogId = await createImportJobLog({
      requestId,
      totalFilesCount: keys.length,
      truncateBeforeLoad,
      syncToDailyCallReportGbqSync,
      s3Prefix: prefix,
      useWorkerPool: false,
      maxConcurrency: null,
      useAdminWorkers: false,
    });

    logger.info('[S3 Import] Found files to import', {
      requestId,
      prefix,
      fileCount: keys.length,
      batchSize: effectiveBatchSize,
      syncToDailyCallReportGbqSync,
    });

    let totalRowsInserted = 0;
    try {
      for (const key of keys) {
        try {
          const inserted = await streamCsvFromS3AndInsert(
            key,
            effectiveBatchSize,
            requestId,
            syncToDailyCallReportGbqSync,
            jobLogId
          );
          totalRowsInserted += inserted;
          logger.info('[S3 Import] File processed', {
            requestId,
            fileKey: key,
            rowsInserted: inserted,
            totalRowsSoFar: totalRowsInserted,
          });
        } catch (fileErr) {
          logger.error('[S3 Import] Error processing file', {
            requestId,
            fileKey: key,
            error: fileErr.message,
            stack: fileErr.stack,
          });
          throw fileErr;
        }
      }

      logger.info('[S3 Import] Import completed successfully', {
        requestId,
        filesProcessed: keys.length,
        totalRowsInserted,
      });

      await finalizeImportJobLog(jobLogId, { status: 'completed' });

      return {
        success: true,
        filesProcessed: keys.length,
        totalRowsInserted,
        jobLogId,
      };
    } catch (streamErr) {
      await finalizeImportJobLog(jobLogId, {
        status: 'failed',
        errorMessage: streamErr?.message || String(streamErr),
      });
      throw streamErr;
    }
  } catch (error) {
    logger.error('[S3 Import] Import failed', {
      requestId,
      error: error.message,
      stack: error.stack,
    });
    return {
      success: false,
      filesProcessed: 0,
      totalRowsInserted: 0,
      error: error.message,
    };
  }
}
