import cron from 'node-cron';
import { env } from '../../../config/env.js';
import db from '../../../models/index.js';
import path from 'path';
import { Storage } from '@google-cloud/storage';
import { fileURLToPath } from 'url';
import moment from 'moment';
import { Client } from 'pg';
import { to as copyTo } from 'pg-copy-streams';
import logger from '../../../utils/logger.js';

//#region [Report Wise Function For Upload]

export const prepareDeltaFilesToProvide = async (report_Type) => {
  let jobLogId = null;
  try {
    let dataTable = null,
      tableName = null;

    let fileNamePrefix = '';
    switch (report_Type) {
      case 'astra_report':
        dataTable = db.AstraReportS3;
        tableName = 'gg_india_sfe.astra_report_s3';
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_ASTRA_REPORT_${moment().format('YYYYMMDD')}_`;
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_ASTRA_REPORT`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'daily_call_details_report':
        tableName = 'gg_india_sfe.daily_call_detail_report_s3';
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_DAILY_CALL_REPORT_${moment().format('YYYYMMDD')}_`;
        dataTable = db.DailyCallDetailReportS3;
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_DAILY_CALL_REPORT`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'calls_and_rcpa_report':
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CALL_RCPA_${moment().format('YYYYMMDD')}_`;
        dataTable = db.CallAndRcpaStatusReportS3;
        tableName = 'gg_india_sfe.call_and_rcpa_status_report_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CALL_RCPA`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'sample_and_promo_report':
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_SAMPLE_AND_PROMO_${moment().format('YYYYMMDD')}_`;
        dataTable = db.SampleAndPromoReportS3;
        tableName = 'gg_india_sfe.sample_and_promo_report_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_SAMPLE_AND_PROMO`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'campaign_report':
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CAMPAIGN_REPORT_${moment().format('YYYYMMDD')}_`;
        dataTable = db.CampaignReportS3;
        tableName = 'gg_india_sfe.campaign_report_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CAMPAIGN_REPORT`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'PC_HIERARCHY':
        dataTable = db.PCHierarchy;
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_PC_HIERARCHY_${moment().format('YYYYMMDD')}_`;
        tableName = 'gg_india_sfe."PC_HIERARCHY"';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_PC_HIERARCHY`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'DIVISION_KPI_MSTR':
        dataTable = db.VwAstraChrtDivisionKpiMstrData;
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_DIVISION_KPI_MSTR_${moment().format('YYYYMMDD')}_`;
        tableName = 'gg_india_sfe.vw_astra_chrt_division_kpi_mstr_data';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_DIVISION_KPI_MSTR`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'chemist_masters':
        dataTable = db.ChemistMastersS3;
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CHEMIST_MASTERS_${moment().format('YYYYMMDD')}_`;
        tableName = 'gg_india_sfe.chemist_masters_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_CHEMIST_MASTERS`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'rcpa':
        dataTable = db.RcpaReportS3;
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_RCPA_${moment().format('YYYYMMDD')}_`;
        tableName = 'gg_india_sfe.rcpa_report_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_RCPA`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
      case 'hcp_masters':
        dataTable = db.HcpMastersS3;
        fileNamePrefix = `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_TM_DOCTOR_LIST_${moment().format('YYYYMMDD')}_`;
        tableName = 'gg_india_sfe.hcp_masters_s3';
        try {
          await deleteFilesByPrefix(
            `${process.env.GCS_FOLDER_NAME || env.GCS_FOLDER_NAME}/GGI_HASHKEY_TM_DOCTOR_LIST`
          );
        } catch (deleteErr) {
          logger.error(
            'Failed to delete existing GCS files before upload, continuing with upload',
            {
              report_type: report_Type,
              error: deleteErr.message,
              stack: deleteErr.stack,
            }
          );
        }
        break;
    }
    if (dataTable && tableName) {
      const totalCount = await dataTable.count({
        col: 'row_fp',
      });
      const batchSize = 50000;

      if (totalCount) {
        const numberOfBatches = Math.ceil(totalCount / batchSize);

        const createdLog = await createLog(report_Type, batchSize, numberOfBatches, totalCount);
        jobLogId = createdLog.id;
        let lastRecId = null;
        for (let i = 0; i < numberOfBatches; i++) {
          lastRecId = await copyChunkToGCS(
            tableName,
            'row_fp',
            lastRecId,
            batchSize,
            `${fileNamePrefix}${i + 1}.csv`
          );
          await updateTableOnFileUpload(jobLogId, i + 1);
        }
        logger.info('Hash key file upload completed successfully', {
          report_type: report_Type,
          total_records: totalCount,
          total_files: numberOfBatches,
          batch_size: batchSize,
          job_log_id: jobLogId,
        });
        updateTableOnFailOrSuccess(jobLogId, 'completed');
      } else {
        logger.warn('No records found in table, skipping file upload', {
          report_type: report_Type,
          table_name: tableName,
          total_count: totalCount,
        });
        const createdLog = await createLog(report_Type, batchSize, 0, totalCount);
        jobLogId = createdLog.id;
        updateTableOnFailOrSuccess(jobLogId, 'completed');
      }
    }
  } catch (ex) {
    logger.error('Hash key file upload failed', {
      report_type: report_Type,
      job_log_id: jobLogId,
      error: ex.message,
      stack: ex.stack,
    });
    if (jobLogId) {
      updateTableOnFailOrSuccess(jobLogId, 'failed');
    } else {
      const createdLog = await createLog(report_Type, 0, 0, 0);
      jobLogId = createdLog.id;
      updateTableOnFailOrSuccess(jobLogId, 'failed');
    }
  }
};
//#endregion

//#region [GCS Upload]
// const uploadBatchToGCS = async (batchNo, rows, fileName) => {
//   const bucket = getBucket();

//   if (!rows.length) return;

//   const file = bucket.file(fileName);

//   const gcsStream = file.createWriteStream({
//     resumable: false,
//     contentType: 'text/csv',
//   });

//   const csvStream = stringify({
//     header: true,
//     columns: Object.keys(rows[0]),
//   });

//   return new Promise((resolve, reject) => {
//     csvStream
//       .pipe(gcsStream)
//       .on('finish', async () => {
//         console.log(`✅ Uploaded ${fileName}`);
//         const sql = `
//         SELECT MAX(${idColumn}) AS last_id
//         FROM (
//           SELECT ${idColumn}
//           FROM ${tableName}
//           WHERE ${idColumn} > $1
//           ORDER BY ${idColumn}
//           LIMIT $2
//         ) t;
//       `;
//         const { rows } = await client.query(sql, [fromId, limit]);
//         resolve(rows[0].last_id);
//       })
//       .on('error', reject);

//     for (const row of rows) {
//       csvStream.write(row);
//     }
//     csvStream.end();
//   });
// };
export const copyChunkToGCS = async (tableName, idColumn = 'row_fp', fromId, limit, fileName) => {
  try {
    const bucket = getBucket();

    const dbConfigs = {
      host: process.env.DB_HOST || env.DB_HOST,
      user: process.env.DB_USER || env.DB_USER,
      port: process.env.DB_PORT || env.DB_PORT,
      schema: process.env.DB_SCHEMA || env.DB_SCHEMA,
      password: process.env.DB_PASSWORD || env.DB_PASSWORD,
      database: process.env.DB_NAME || env.DB_NAME,
    };

    const pgClient = new Client(dbConfigs);

    const file = bucket.file(fileName);

    const gcsStream = file.createWriteStream({
      resumable: false,
      contentType: 'text/csv',
      highWaterMark: 8 * 1024 * 1024, // important for speed
    });

    const sqlToFetchStore = `
      COPY (
        SELECT ${idColumn}
        FROM ${tableName}
        ${fromId ? 'WHERE ' + idColumn + '>' + fromId : ''}
        ORDER BY ${idColumn}
        LIMIT ${limit}
      ) TO STDOUT WITH CSV HEADER
    `;

    try {
      logger.info('Starting data export to GCS', {
        file_name: fileName,
        table_name: tableName,
        from_id: fromId,
        limit: limit,
      });

      await pgClient.connect();

      const copyStream = pgClient.query(copyTo(sqlToFetchStore));

      // Await stream completion
      await new Promise((resolve, reject) => {
        copyStream.pipe(gcsStream).on('finish', resolve).on('error', reject);

        copyStream.on('error', reject);
        gcsStream.on('error', reject);
      });
      logger.info('File uploaded to GCS successfully', {
        file_name: fileName,
        table_name: tableName,
      });
      const sqlToGetLastID = `
        SELECT MAX(${idColumn}) AS last_id
        FROM (
          SELECT ${idColumn}
          FROM ${tableName}
          ${fromId ? 'WHERE ' + idColumn + ' > ' + fromId : ''}
          ORDER BY ${idColumn}
          LIMIT ${limit}
        ) t;
      `;
      const { rows } = await pgClient.query(sqlToGetLastID);
      return rows[0].last_id;
    } catch (err) {
      logger.error('Failed to copy chunk to GCS', {
        file_name: fileName,
        table_name: tableName,
        error: err.message,
        stack: err.stack,
      });
      throw err; // rethrow so caller can decide retry/stop
    } finally {
      // 🔒 ALWAYS close DB connection
      await pgClient.end().catch(() => {});
    }
  } catch (ex) {
    logger.error('Critical error in copyChunkToGCS', {
      error: ex.message,
      stack: ex.stack,
    });
    throw ex;
  }
};
export const deleteFilesByPrefix = async (prefix) => {
  const bucket = getBucket();

  const [files] = await bucket.getFiles({ prefix });

  const count = files.length;

  if (count === 0) {
    logger.info('No files found for deletion', { prefix });
    return 0;
  }
  logger.info('Starting file deletion from GCS', { prefix, file_count: count });

  // Delete files
  await bucket.deleteFiles({ prefix });

  logger.info('Files deleted from GCS successfully', { prefix, deleted_count: count });
  return count;
};
export const getBucket = () => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  // 🔐 Load service account JSON
  const storage = new Storage({
    projectId: process.env.GCS_PROJECT_ID || env.GCS_PROJECT_ID,
    keyFilename: path.resolve(
      __dirname,
      process.env.GCS_APPLICATION_CREDENTIALS || env.GCS_APPLICATION_CREDENTIALS
    ), // Path to your service account JSON
  });

  const bucketName = process.env.GCS_BUCKET_NAME || env.GCS_BUCKET_NAME;
  const bucket = storage.bucket(bucketName);
  return bucket;
};

// Just For Testing
export const downloadFile = async () => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const bucket = getBucket();
  const srcFileName = 'ASTRA-GENIE/GGI_HASHKEY_ASTRA_REPORT_20260225_2.csv';
  const destFileName = path.join(__dirname, 'report.csv');

  await bucket.file(srcFileName).download({ destination: destFileName });

  logger.info('File downloaded successfully', {
    source: srcFileName,
    destination: destFileName,
  });
};
//#endregion

//#region [Status Managemnt of Sync]
export const createLog = async (report_type, batch_size, total_files_to_upload, total_records) => {
  let createdRecord = await db.GbqHashkeySyncLogs.create({
    report_type: report_type,
    batch_size: batch_size,
    total_files_to_upload: total_files_to_upload,
    job_started_at: new Date(),
    status: 'started',
    total_records: total_records,
  });
  createdRecord = createdRecord.toJSON();
  return createdRecord;
};
export const updateTableOnFileUpload = async (logId, file_uploaded_count) => {
  const updatedRecord = await db.GbqHashkeySyncLogs.update(
    {
      total_file_uploaded: file_uploaded_count,
      updated_at: new Date(),
    },
    {
      where: {
        id: logId,
      },
    }
  );
  return;
};
export const updateTableOnFailOrSuccess = async (logId, status) => {
  const updatedRecord = await db.GbqHashkeySyncLogs.update(
    {
      job_ended_at: new Date(),
      updated_at: new Date(),
      status: status,
    },
    {
      where: {
        id: logId,
      },
    }
  );
  return;
};
//#endregion

export const cronCoreLogic = async () => {
  logger.info('Hash key file generation CRON job started', {
    cron_schedule: '00 18 * * * (IST)',
    timestamp: new Date().toISOString(),
  });

  //#region [1. Astra Report]
  try {
    logger.info('Processing astra_report hash key files', { report_type: 'astra_report' });
    await prepareDeltaFilesToProvide('astra_report');
    logger.info('Astra report hash key files processed successfully', {
      report_type: 'astra_report',
    });
  } catch (ex) {
    logger.error('Failed to process astra_report hash key files', {
      report_type: 'astra_report',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [2. Daily Call Report]
  try {
    logger.info('Processing daily_call_details_report hash key files', {
      report_type: 'daily_call_details_report',
    });
    await prepareDeltaFilesToProvide('daily_call_details_report');
    logger.info('Daily call details report hash key files processed successfully', {
      report_type: 'daily_call_details_report',
    });
  } catch (ex) {
    logger.error('Failed to process daily_call_details_report hash key files', {
      report_type: 'daily_call_details_report',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [3. Calls and RCPA report]
  try {
    logger.info('Processing calls_and_rcpa_report hash key files', {
      report_type: 'calls_and_rcpa_report',
    });
    await prepareDeltaFilesToProvide('calls_and_rcpa_report');
    logger.info('Calls and RCPA report hash key files processed successfully', {
      report_type: 'calls_and_rcpa_report',
    });
  } catch (ex) {
    logger.error('Failed to process calls_and_rcpa_report hash key files', {
      report_type: 'calls_and_rcpa_report',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [4. Sample and Promo report]
  try {
    logger.info('Processing sample_and_promo_report hash key files', {
      report_type: 'sample_and_promo_report',
    });
    await prepareDeltaFilesToProvide('sample_and_promo_report');
    logger.info('Sample and promo report hash key files processed successfully', {
      report_type: 'sample_and_promo_report',
    });
  } catch (ex) {
    logger.error('Failed to process sample_and_promo_report hash key files', {
      report_type: 'sample_and_promo_report',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [5. Campaign report]
  try {
    logger.info('Processing campaign_report hash key files', {
      report_type: 'campaign_report',
    });
    await prepareDeltaFilesToProvide('campaign_report');
    logger.info('Campaign report hash key files processed successfully', {
      report_type: 'campaign_report',
    });
  } catch (ex) {
    logger.error('Failed to process campaign_report hash key files', {
      report_type: 'campaign_report',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [6. PC_HIERARCHY]
  try {
    logger.info('Processing PC_HIERARCHY hash key files', {
      report_type: 'PC_HIERARCHY',
    });
    await prepareDeltaFilesToProvide('PC_HIERARCHY');
    logger.info('PC_HIERARCHY hash key files processed successfully', {
      report_type: 'PC_HIERARCHY',
    });
  } catch (ex) {
    logger.error('Failed to process PC_HIERARCHY hash key files', {
      report_type: 'PC_HIERARCHY',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [8. DIVISION_KPI_MSTR]
  try {
    logger.info('Processing DIVISION_KPI_MSTR hash key files', {
      report_type: 'DIVISION_KPI_MSTR',
    });
    await prepareDeltaFilesToProvide('DIVISION_KPI_MSTR');
    logger.info('DIVISION_KPI_MSTR hash key files processed successfully', {
      report_type: 'DIVISION_KPI_MSTR',
    });
  } catch (ex) {
    logger.error('Failed to process DIVISION_KPI_MSTR hash key files', {
      report_type: 'DIVISION_KPI_MSTR',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [9. Chemist Masters]
  try {
    logger.info('Processing chemist_masters hash key files', {
      report_type: 'chemist_masters',
    });
    await prepareDeltaFilesToProvide('chemist_masters');
    logger.info('Chemist masters hash key files processed successfully', {
      report_type: 'chemist_masters',
    });
  } catch (ex) {
    logger.error('Failed to process chemist_masters hash key files', {
      report_type: 'chemist_masters',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [10. RCPA Report]
  try {
    logger.info('Processing rcpa hash key files', {
      report_type: 'rcpa',
    });
    await prepareDeltaFilesToProvide('rcpa');
    logger.info('RCPA report hash key files processed successfully', {
      report_type: 'rcpa',
    });
  } catch (ex) {
    logger.error('Failed to process rcpa hash key files', {
      report_type: 'rcpa',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  //#region [11. HCP Masters]
  try {
    logger.info('Processing hcp_masters hash key files', {
      report_type: 'hcp_masters',
    });
    await prepareDeltaFilesToProvide('hcp_masters');
    logger.info('HCP masters hash key files processed successfully', {
      report_type: 'hcp_masters',
    });
  } catch (ex) {
    logger.error('Failed to process hcp_masters hash key files', {
      report_type: 'hcp_masters',
      error: ex.message,
      stack: ex.stack,
    });
  }
  //#endregion

  logger.info('Hash key file generation CRON job completed', {
    timestamp: new Date().toISOString(),
  });
};

cron.schedule(
  process.env.DELTA_LOAD_PROVIDE_SCHEDULE || env.DELTA_LOAD_PROVIDE_SCHEDULE || '30 12 * * *',
  async () => {
    await cronCoreLogic();
  },
  {
    timezone: 'Asia/Kolkata',
  }
);
