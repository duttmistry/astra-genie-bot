import { Client } from 'pg';
import copyFrom from 'pg-copy-streams';
import { S3Client, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { pipeline } from 'stream/promises';
import { env } from '../../../config/env.js';
import db from '../../../models/index.js';
import { v4 as uuidv4 } from 'uuid';

const s3 = new S3Client({ region: 'ap-south-1' });

//#region [Core functions To Import From CSV]
export const importCsvFromS3 = async () => {
  let jobLogId = null;
  try {
    const pgClient = new Client({
      host: process.env.DB_HOST || env.DB_HOST,
      user: process.env.DB_USER || env.DB_USER,
      port: process.env.DB_PORT || env.DB_PORT,
      schema: process.env.DB_SCHEMA || env.DB_SCHEMA,
      password: process.env.DB_PASSWORD || env.DB_PASSWORD,
      database: process.env.DB_NAME || env.DB_NAME,
    });

    await pgClient.connect();

    // 1️⃣ List all files with prefix
    const listResponse = await s3.send(
      new ListObjectsV2Command({
        Bucket: process.env.AWS_S3_BUCKET || env.AWS_S3_BUCKET,
        Prefix:
          process.env.S3_DAILY_CALL_DETAIL_PREFIX ||
          env.S3_DAILY_CALL_DETAIL_PREFIX ||
          'ASTRA_GENIE_CALL_DETAIL', // 👈 change this
      })
    );

    const files = listResponse.Contents || [];

    if (!files.length) {
      console.log('No files found.');
      return;
    }
    try {
      jobLogId = await createImportJobLog({
        requestId: uuidv4(),
        totalFilesCount: files.length,
        truncateBeforeLoad: true,
        syncToDailyCallReportGbqSync: false,
        s3Prefix:
          process.env.S3_DAILY_CALL_DETAIL_PREFIX ||
          env.S3_DAILY_CALL_DETAIL_PREFIX ||
          'ASTRA_GENIE_CALL_DETAIL',
        useWorkerPool: false,
        maxConcurrency: 0,
        useAdminWorkers: false,
      });
    } catch (err) {
      console.error('Error during import:', err);
    }
    let columnList = null; // to store column list from the first file
    await pgClient.query('TRUNCATE TABLE gg_india_sfe.daily_call_detail_report_s3;');
    // 2️⃣ Process each file sequentially
    for (const file of files) {
      if (!columnList || columnList?.length === 0) {
        columnList = await getColumnList(file.Key);
      }
      console.log(`Importing: ${file.Key}`);

      const { Body } = await s3.send(
        new GetObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET || env.AWS_S3_BUCKET,
          Key: file.Key,
        })
      );

      const copyStream = pgClient.query(
        copyFrom.from(`COPY gg_india_sfe.daily_call_detail_report_s3 (${columnList}) FROM STDIN CSV HEADER`)
      );

      await pipeline(Body, copyStream);

      console.log(`✅ Finished: ${file.Key}`);
      await updateJobLogProgress(jobLogId, { recordsDelta: 0, filesDelta: 1 });
    }
    await finalizeImportJobLog(jobLogId, { status: 'completed' });

    await pgClient.end();
    console.log('🎉 All imports completed');
  } catch (error) {
    console.error('Import error:', error);
    if (jobLogId) {
      await finalizeImportJobLog(jobLogId, { status: 'failed', errorMessage: error.message });
    }
  }
};
export const getColumnList = async (fileName) => {
  const response = await s3.send(
    new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || env.AWS_S3_BUCKET,
      Key: fileName,
      Range: 'bytes=0-2048', // first 2KB only
    })
  );

  const bodyString = await response.Body.transformToString();
  const firstLine = bodyString.split('\n')[0];
  const csvColumns = firstLine.split(',');
  // Escape embedded double-quotes (standard PostgreSQL identifier quoting) to prevent
  // SQL injection via malicious column names in the S3 CSV header.
  const columnList = csvColumns.map((col) => `"${col.trim().replace(/"/g, '""')}"`).join(',');
  return columnList;
};
//#endregion

//#region [Log Functions]
export async function createImportJobLog({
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
export async function finalizeImportJobLog(jobLogId, { status, errorMessage = null }) {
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
export async function updateJobLogProgress(jobLogId, { recordsDelta = 0, filesDelta = 0 }) {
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

//#endregion

export const importDailyCallDetailFromS3 = async (req, res) => {
  try {
    await importCsvFromS3();
    res.json({ message: 'Import started. Check logs for progress.' });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ error: 'Import failed. Check server logs.' });
  }
};
