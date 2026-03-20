//#region [Imports]
import { Client } from 'pg';
import copyFrom from 'pg-copy-streams';
import {
  S3Client,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { pipeline } from 'stream/promises';
import { env } from '../../../config/env.js';
import db from '../../../models/index.js';
import moment from 'moment-timezone';
import logger from '../../../utils/logger.js';
import emailService from '../../../services/email.service.js';

//#endregion

//#region [Configs]
const s3 = new S3Client({ region: process.env.AWS_REGION || env.AWS_REGION });
const dbConfigs = {
  host: process.env.DB_HOST || env.DB_HOST,
  user: process.env.DB_USER || env.DB_USER,
  port: process.env.DB_PORT || env.DB_PORT,
  schema: process.env.DB_SCHEMA || env.DB_SCHEMA,
  password: process.env.DB_PASSWORD || env.DB_PASSWORD,
  database: process.env.DB_NAME || env.DB_NAME,
};
const awsBucketName = process.env.AWS_S3_BUCKET || env.AWS_S3_BUCKET;
//#endregion

//#region [Core functions To Import From CSV]
export const processInsertFromS3 = async (
  report_key,
  log_reference_id,
  isFullLoad = false,
  fileNamePrefix
) => {
  //#region [Variable Declaration]
  let jobLogId = log_reference_id;
  let tableName = '',
    prefix = fileNamePrefix;
  let useColumnNamesAsItIs = false;
  //#endregion

  //#region [Variable Assignments based on Report Key and isFullLoad]
  switch (report_key) {
    case 'ASTRA_REPORT':
      tableName = 'astra_report_s3';
      break;
    case 'DAILY_CALL_REPORT':
      tableName = 'daily_call_detail_report_s3';
      break;
    case 'CALL_RCPA':
      tableName = 'call_and_rcpa_status_report_s3';
      break;
    case 'SAMPLE_AND_PROMO':
      tableName = 'sample_and_promo_report_s3';
      break;
    case 'CAMPAIGN_REPORT':
      tableName = 'campaign_report_s3';
      break;
    case 'PC_HIERARCHY':
      tableName = 'PC_HIERARCHY';
      useColumnNamesAsItIs = true;
      break;
    case 'DIVISION_KPI_MSTR':
      tableName = 'vw_astra_chrt_division_kpi_mstr_data';
      break;
    case 'CHEMIST_LIST':
      tableName = 'chemist_masters_s3';
      break;
    case 'RCPA':
      tableName = 'rcpa_report_s3';
      break;
    case 'TM_DOCTOR_LIST':
      tableName = 'hcp_masters_s3';
      break;
  }
  if (!tableName || !prefix) {
    await finalizeImportJobLog(jobLogId, {
      status: 'failed',
      errorMessage: 'No table / prefix specified for provided report_key',
    });
    return;
  }

  // Early exit: if total_record_count is 0, no records to process
  const logEntry = await db.GbqAppS3SyncLogs.findOne({ where: { id: jobLogId } });
  if (logEntry && Number(logEntry.total_record_count ?? 0) <= 0) {
    logger.info(
      `[S3Insert] Job ${jobLogId}: total_record_count is 0, skipping process and marking as completed.`
    );
    await finalizeImportJobLog(jobLogId, { status: 'completed' });
    return;
  }
  //#endregion

  //#region [Core Logic]
  //#region 1.Connect Database
  try {
    const pgClient = new Client(dbConfigs);
    await pgClient.connect();
    //#endregion
    try {
      // Before Starting Process Store Count of
      try {
        console.log(dbConfigs.schema, tableName, 'Details To Check');
        const totalCountExists = await pgClient.query(`
            SELECT COUNT(row_fp) AS count FROM ${dbConfigs.schema}."${tableName}"
            `);

        await updateBeforeAfterSyncCount(
          jobLogId,
          'total_count_before_sync',
          totalCountExists.rows[0].count
        );
      } catch (ex) {
        console.error('Error In Updating Table Count', ex.message);
      }

      //#region 2.List all files with prefix
      const listResponse = await s3.send(
        new ListObjectsV2Command({
          Bucket: awsBucketName,
          Prefix: prefix, // 👈 change this
        })
      );
      const files = listResponse.Contents || [];
      if (!files.length) {
        console.log('No files found.');
        await finalizeImportJobLog(jobLogId, { status: 'completed' });
        return;
      }
      //#endregion

      //#region 3.Process each file sequentially
      let columnList = null; // to store column list from the first file
      if (isFullLoad) {
        await pgClient.query(`TRUNCATE TABLE ${dbConfigs.schema}."${tableName}";`);
      }

      let tempTableName = `${dbConfigs.schema}.temp_${tableName}_insert`;
      // 2️⃣ Ensure clean staging table

      await pgClient.query(`DROP TABLE IF EXISTS ${tempTableName}`);

      await pgClient.query(`
        CREATE UNLOGGED TABLE ${tempTableName}
        (LIKE ${dbConfigs.schema}."${tableName}" INCLUDING DEFAULTS);
    `);

      for (const file of files) {
        try {
          if (!columnList || columnList?.length === 0) {
            columnList = await getColumnList(file.Key, useColumnNamesAsItIs);
          }
          console.log(`Importing: ${file.Key}`);

          const { Body } = await s3.send(
            new GetObjectCommand({
              Bucket: awsBucketName,
              Key: file.Key,
            })
          );
          // 1. Truncate Current Temp table
          await pgClient.query(`TRUNCATE table ${tempTableName}`);

          // 2. Insert Data in Temp table
          const copyStream = pgClient.query(
            copyFrom.from(`COPY ${tempTableName}
              (${columnList})
           FROM STDIN CSV HEADER`)
          );
          await pipeline(Body, copyStream);

          // 3. Get Count Records to Delete
          const fileRecordCount = await pgClient.query(`
          SELECT COUNT(*) AS count FROM ${tempTableName}
          `);

          fileRecordCount.stagingCount = Number(fileRecordCount.rows[0].count);

          //4. Insert Into Main Table
          const insertedRows = await pgClient.query(`
            INSERT INTO ${dbConfigs.schema}."${tableName}"
            (${columnList}) 
            SELECT ${columnList}
            FROM ${tempTableName}
            ON CONFLICT (row_fp) DO NOTHING`);

          console.log(`✅ Finished: ${file.Key}`);
          await updateJobLogProgress(jobLogId, {
            success_record_count: insertedRows.rowCount,
            success_file_count: 1,
            failed_file_count: 0,
            process_records_count: fileRecordCount.stagingCount,
          });

          // Delete the file from S3 after successful import
          // try {
          //   await s3.send(new DeleteObjectCommand({ Bucket: awsBucketName, Key: file.Key }));
          //   logger.info(`[S3Import] Deleted S3 file after successful import: ${file.Key}`);
          // } catch (delErr) {
          //   logger.warn(`[S3Import] Failed to delete S3 file after import: ${file.Key}`, { error: delErr.message });
          // }
        } catch (ex) {
          const errParts = [`Error While Processing File - ${file.Key} with the message, ${ex.message}`];
          if (ex.where) errParts.push(`Context: ${ex.where}`);
          if (ex.detail) errParts.push(`Detail: ${ex.detail}`);
          await updateJobLogProgress(jobLogId, {
            success_record_count: 0,
            success_file_count: 0,
            failed_file_count: 1,
            process_records_count: 0,
            error_message: errParts.join(' | '),
          });
        }
      }

      await finalizeImportJobLog(jobLogId, { status: 'completed' });

      await pgClient.query(`DROP TABLE IF EXISTS ${tempTableName}`);

      try {
        const totalCountAfterProcess = await pgClient.query(`
        SELECT COUNT(row_fp) AS count FROM ${dbConfigs.schema}."${tableName}"
        `);
        await updateBeforeAfterSyncCount(
          jobLogId,
          'total_count_after_sync',
          totalCountAfterProcess.rows[0].count
        );
      } catch (ex) {
        console.error('Error In Updating Table Count', ex.message);
      }

      await pgClient.end();
      console.log('🎉 All imports completed');

      //#endregion
    } catch (error) {
      await pgClient.end();
      throw error;
    }
  } catch (ex) {
    console.error('Error in processInsertFromS3:', ex);
    throw ex;
  }
  //#endregion
};

export const processDeleteFromS3 = async (report_key, log_reference_id, file_prefix) => {
  //#region [Variable Declaration]
  let jobLogId = log_reference_id;
  let tableName = '',
    prefix = file_prefix;
  //#endregion

  //#region [Variable Assignments based on Report Key and isFullLoad]
  switch (report_key) {
    case 'ASTRA_REPORT':
      tableName = 'astra_report_s3';
      break;
    case 'DAILY_CALL_REPORT':
      tableName = 'daily_call_detail_report_s3';
      break;
    case 'CALL_RCPA':
      tableName = 'call_and_rcpa_status_report_s3';
      break;
    case 'SAMPLE_AND_PROMO':
      tableName = 'sample_and_promo_report_s3';
      break;
    case 'CAMPAIGN_REPORT':
      tableName = 'campaign_report_s3';
      break;
    case 'PC_HIERARCHY':
      tableName = 'PC_HIERARCHY';
      break;
    case 'DIVISION_KPI_MSTR':
      tableName = 'vw_astra_chrt_division_kpi_mstr_data';
      break;
    case 'CHEMIST_LIST':
      tableName = 'chemist_masters_s3';
      break;
    case 'RCPA':
      tableName = 'rcpa_report_s3';
      break;
    case 'TM_DOCTOR_LIST':
      tableName = 'hcp_masters_s3';
      break;
  }
  if (!tableName || !prefix) {
    await finalizeImportJobLog(jobLogId, {
      status: 'failed',
      errorMessage: 'No table / prefix specified for provided report_key',
    });
    return;
  }

  // Early exit: if total_record_count is 0, no records to process
  const logEntry = await db.GbqAppS3SyncLogs.findOne({ where: { id: jobLogId } });
  if (logEntry && Number(logEntry.total_record_count ?? 0) <= 0) {
    logger.info(
      `[S3Delete] Job ${jobLogId}: total_record_count is 0, skipping process and marking as completed.`
    );
    await finalizeImportJobLog(jobLogId, { status: 'completed' });
    return;
  }
  //#endregion

  //#region [Core Logic]
  try {
    //#region 1.Connect Database
    const pgClient = new Client(dbConfigs);
    await pgClient.connect();
    //#endregion
    try {
      // Before Starting Process Store Count of
      try {
        const totalCountExists = await pgClient.query(`
            SELECT COUNT(row_fp) AS count FROM ${dbConfigs.schema}."${tableName}"
            `);
        await updateBeforeAfterSyncCount(
          jobLogId,
          'total_count_before_sync',
          totalCountExists.rows[0].count
        );
      } catch (ex) {
        console.error('Error In Updating Table Count', ex.message);
      }
      //#region 2.List all files with prefix
      const listResponse = await s3.send(
        new ListObjectsV2Command({
          Bucket: awsBucketName,
          Prefix: prefix, // 👈 change this
        })
      );
      const files = listResponse.Contents || [];
      if (!files.length) {
        console.log('No files found.');
        await finalizeImportJobLog(jobLogId, { status: 'completed' });
        return;
      }
      //#endregion

      //#region 3.Process each file sequentially
      let columnList = null; // to store column list from the first file

      // await finalizeImportJobLog(jobLogId, { status: 'processing' });
      let tempTableName = `${dbConfigs.schema}.temp_${tableName}_delete`;
      // 2️⃣ Ensure clean staging table

      await pgClient.query(`DROP TABLE IF EXISTS ${tempTableName}`);

      await pgClient.query(`
      CREATE UNLOGGED TABLE ${tempTableName}(
        row_fp int8 NULL,
        archive_flag bool NULL
      );
    `);

      for (const file of files) {
        try {
          if (!columnList || columnList?.length === 0) {
            columnList = await getColumnList(file.Key);
            console.log('columnList: ', columnList);
          }
          console.log(`Importing for Delete: ${file.Key}`);

          const { Body } = await s3.send(
            new GetObjectCommand({
              Bucket: awsBucketName,
              Key: file.Key,
            })
          );
          // 1. Truncate Current Temp table
          await pgClient.query(`TRUNCATE table ${tempTableName}`);

          // 2. Insert Data in Temp table
          const copyStream = pgClient.query(
            copyFrom.from(`COPY ${tempTableName}
           FROM STDIN CSV HEADER`)
          );
          await pipeline(Body, copyStream);

          // 3. Get Count Records to Delete
          const fileRecordCount = await pgClient.query(`
          SELECT COUNT(*) AS count FROM ${tempTableName}
          `);

          fileRecordCount.stagingCount = Number(fileRecordCount.rows[0].count);

          const deleteResult = await pgClient.query(`
          DELETE FROM ${dbConfigs.schema}."${tableName}" m
          USING ${tempTableName} b
          WHERE m.row_fp = b.row_fp;
           `);

          console.log(`✅ Finished: ${file.Key}`);
          await updateJobLogProgress(jobLogId, {
            success_record_count: deleteResult ? deleteResult.rowCount : 0,
            success_file_count: 1,
            process_records_count: fileRecordCount.stagingCount,
          });

          // Delete the file from S3 after successful deletion sync
          // try {
          //   await s3.send(new DeleteObjectCommand({ Bucket: awsBucketName, Key: file.Key }));
          //   logger.info(`[S3Delete] Deleted S3 file after successful deletion sync: ${file.Key}`);
          // } catch (delErr) {
          //   logger.warn(`[S3Delete] Failed to delete S3 file after deletion sync: ${file.Key}`, { error: delErr.message });
          // }
        } catch (ex) {
          await updateJobLogProgress(jobLogId, {
            success_record_count: 0,
            success_file_count: 0,
            failed_file_count: 1,
            process_records_count: 0,
            error_message: `Error While Processing File - ${file.Key} with the message, ${ex.message}`,
          });
        }
      }
      await finalizeImportJobLog(jobLogId, { status: 'completed' });
      await pgClient.query(`DROP TABLE IF EXISTS ${tempTableName}`);

      try {
        const totalCountAfterProcess = await pgClient.query(`
        SELECT COUNT(row_fp) AS count FROM ${dbConfigs.schema}."${tableName}"
        `);

        await updateBeforeAfterSyncCount(
          jobLogId,
          'total_count_after_sync',
          totalCountAfterProcess.rows[0].count
        );
      } catch (ex) {
        console.error('Error In Updating Table Count', ex.message);
      }
      await pgClient.end();
      console.log('🎉 All deletion completed');
      //#endregion
    } catch (ex) {
      await pgClient.end();
      throw ex;
    }
  } catch (error) {
    console.error('Import error:', error);
    throw error;
  }
  //#endregion
};

export const getColumnList = async (fileName, useColumnNamesAsItIs) => {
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
  const columnList = csvColumns
    .map((col) => `"${useColumnNamesAsItIs ? col.trim() : col?.toLowerCase()?.trim()}"`)
    .join(',');
  return columnList;
};
//#endregion

//#region [Log Functions]
// Final Complete / Error Log
export async function finalizeImportJobLog(jobLogId, { status, errorMessage = null }) {
  if (!jobLogId) return;

  const LogModel = db.GbqAppS3SyncLogs;
  if (!LogModel) return;

  const updateObject = {
    updated_at: new Date(),
    app_status: status,
    app_ended_at: new Date(),
  };

  if (errorMessage) {
    const { sequelize } = db;
    updateObject.app_fail_reason = sequelize.fn(
      'CONCAT',
      sequelize.fn('COALESCE', sequelize.col('app_fail_reason'), ''),
      '\n',
      errorMessage
    );
  }

  await LogModel.update(updateObject, { where: { id: jobLogId } });
}
// Update Log
export async function updateJobLogProgress(
  jobLogId,
  {
    success_record_count = 0,
    success_file_count = 0,
    process_records_count = 0,
    failed_file_count = 0,
    error_message = '',
  }
) {
  if (!jobLogId) return;

  const LogModel = db.GbqAppS3SyncLogs;
  if (!LogModel) return;
  const { sequelize } = db;
  const updates = {};
  if (error_message && failed_file_count) {
    updates.app_fail_reason = sequelize.fn(
      'CONCAT',
      sequelize.fn('COALESCE', sequelize.col('app_fail_reason'), ''),
      '\n',
      error_message
    );
  }
  if (success_record_count) {
    updates.app_success_sync_count = sequelize.literal(
      `app_success_sync_count + ${Number(success_record_count)}`
    );
  }
  if (success_file_count) {
    updates.app_success_file_count = sequelize.literal(
      `app_success_file_count + ${Number(success_file_count)}`
    );
  }
  if (failed_file_count) {
    updates.app_fail_file_count = sequelize.literal(
      `app_fail_file_count + ${Number(failed_file_count)}`
    );
  }
  if (process_records_count) {
    updates.app_processed_records_count = sequelize.literal(
      `app_processed_records_count + ${Number(process_records_count)}`
    );
  }
  if (Object.keys(updates).length > 0) {
    await LogModel.update(updates, { where: { id: jobLogId } });
  }
}

export const updateSyncLogAppStatus = async (log_reference_id, status) => {
  await db.GbqAppS3SyncLogs.update(
    {
      app_status: status,
      app_started_at: new Date(),
      updated_at: new Date(),
    },
    {
      where: {
        id: log_reference_id,
      },
    }
  );
};

export const updateBeforeAfterSyncCount = async (log_reference_id, column_name, count) => {
  const updates = {};
  updates[`${column_name}`] = count;
  await db.GbqAppS3SyncLogs.update(updates, {
    where: {
      id: log_reference_id,
    },
  });
};
//#endregion

//#region [Associated Function to Create And Delete Data]
export const insertDataUsingS3 = async (
  report_key,
  log_reference_id,
  isFullLoad = false,
  file_prefix
) => {
  if (log_reference_id && report_key) {
    try {
      await updateSyncLogAppStatus(log_reference_id, 'started');
      await processInsertFromS3(report_key, log_reference_id, isFullLoad, file_prefix);
    } catch (ex) {
      /* istanbul ignore next */
      if (log_reference_id) {
        await finalizeImportJobLog(log_reference_id, {
          status: 'failed',
          errorMessage: ex.message,
        });
      }
      console.error('error in insertDataUsingS3:', ex);
    }
  }
};
export const deleteDataUsingS3 = async (report_key, log_reference_id, file_prefix) => {
  if (log_reference_id && report_key) {
    try {
      await updateSyncLogAppStatus(log_reference_id, 'started');
      await processDeleteFromS3(report_key, log_reference_id, file_prefix);
    } catch (ex) {
      /* istanbul ignore next */
      if (log_reference_id) {
        await finalizeImportJobLog(log_reference_id, {
          status: 'failed',
          errorMessage: ex.message,
        });
      }
      console.error('error in deleteDataUsingS3:', ex);
    }
  }
};
//#endregion
