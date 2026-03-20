import { insertDataUsingS3, deleteDataUsingS3 } from '../services/gbqS3DataSync.service.js';
import { fetchPendingProcessToExecute } from '../services/dataSyncTrigger.service.js';
import db from '../../../models/index.js';
import { refreshMaterializedViewByReportKey } from '../services/mv-refresh-by-report-key.service.js';
import logger from '../../../utils/logger.js';
import emailService from '../../../services/email.service.js';
import { getSiteSettings } from '../../reports/services/site-settings.service.js';
import moment from 'moment-timezone';
import { env } from '../../../config/env.js';

class S3ImportQueueService {
  constructor() {
    if (S3ImportQueueService.instance) {
      return S3ImportQueueService.instance;
    }

    this.isRunning = false;
    S3ImportQueueService.instance = this;
  }

  async trigger() {
    if (this.isRunning) {
      console.log('Queue already running, skipping trigger');
      return;
    }

    this.isRunning = true;
    console.log('Queue started');

    try {
      const currentTimeStamp = moment().tz('Asia/Kolkata');
      const pauseStartTime = moment(
        currentTimeStamp.format(
          process.env.GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_BEGINS ||
            env.GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_BEGINS ||
            'DD-MM-YYYY HH:mm:ss'
        ),
        'DD-MM-YYYY HH:mm:ss'
      ).tz('Asia/Kolkata');
      const pauseEndTime = moment(
        currentTimeStamp.format(
          process.env.GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_ENDS ||
            env.GBQ_S3_IMPORT_SCHEDULE_PAUSE_TIME_ENDS ||
            'DD-MM-YYYY HH:mm:ss'
        ),
        'DD-MM-YYYY HH:mm:ss'
      ).tz('Asia/Kolkata');
      if (
        !(
          currentTimeStamp.isSameOrAfter(pauseStartTime) &&
          currentTimeStamp.isSameOrBefore(pauseEndTime)
        )
      ) {
        await this.processLoop();
      } else {
        console.info(
          `${currentTimeStamp.format('DD-MM-YYYY HH:mm:ss')} - Process has been paused during ${pauseStartTime.format('DD-MM-YYYY HH:mm:ss')} - ${pauseEndTime.format('DD-MM-YYYY HH:mm:ss')}`
        );
        logger.info(`[Queue] Process paused during scheduled time window`, {
          currentTime: currentTimeStamp.format('DD-MM-YYYY HH:mm:ss'),
          pauseStartTime: pauseStartTime.format('DD-MM-YYYY HH:mm:ss'),
          pauseEndTime: pauseEndTime.format('DD-MM-YYYY HH:mm:ss'),
        });
      }
    } catch (err) {
      console.error('Queue crashed:', err);
    } finally {
      this.isRunning = false;
      console.log('Queue stopped');
    }
  }

  /**
   * Core loop
   */
  async processLoop() {
    while (true) {
      const job = await this.fetchNextPending();

      if (!job) {
        console.log('No pending jobs');
        break;
      }

      try {
        const fileType = job.file_type?.toLowerCase();
        if (fileType === 'insert' || fileType === 'full') {
          await insertDataUsingS3(
            job.process_name,
            job.id,
            fileType === 'full',
            job.file_name_prefix
          );
        } else {
          await deleteDataUsingS3(job.process_name, job.id, job.file_name_prefix);
        }

        const operation = fileType === 'delete' ? 'delete' : 'insert';

        // If total_record_count is 0, job was already marked completed — skip validation, MV refresh, and email
        const logRecord = await db.GbqAppS3SyncLogs.findOne({ where: { id: job.id } });
        if (Number(logRecord?.total_record_count ?? 0) <= 0) {
          logger.info(
            `[Queue] Job ${job.id}: total_record_count is 0, skipping validation, MV refresh and email.`
          );
          await db.GbqAppS3SyncLogs.update(
            { mv_refresh_status: 'skipped' },
            { where: { id: job.id } }
          );
          continue;
        }

        const isValid = await this.validateJobResult(job);
        if (
          isValid &&
          job.process_name != 'DIVISION_KPI_MSTR' &&
          job.process_name != 'PC_HIERARCHY'
        ) {
          await this.handleMvRefresh(job, operation);
          await this.handleSuccessEmail(job);
        }
        await this.handleFailureEmail(job);
      } catch (err) {
        if (job) {
          await this.markFailed(job.id, err.message);
        }
        logger.error(`[Queue] Job failed: ${job.id}`, {
          reportKey: job?.report_key,
          error: err.message,
          stack: err.stack,
        });
        console.error(`Job failed: ${job.id}`, err);
      }
    }
  }

  // ------------------------
  // Job Validation
  // ------------------------

  async validateJobResult(job) {
    const logRecord = await db.GbqAppS3SyncLogs.findOne({ where: { id: job.id } });
    const log = logRecord?.toJSON?.() ?? {};

    const totalRecordCount = Number(log.total_record_count ?? 0);
    const fileCount = Number(log.file_count ?? 0);
    const appProcessedRecordsCount = Number(log.app_processed_records_count ?? 0);
    const appSuccessFileCount = Number(log.app_success_file_count ?? 0);

    // app_success_file_count !== file_count → file count not matched
    if (appSuccessFileCount !== fileCount) {
      const reason = `File count not matched (expected: ${fileCount}, processed: ${appSuccessFileCount})`;
      logger.warn(`[Queue] Job ${job.id}: ${reason}`);
      await this.setJobFailed(job.id, reason);
      return false;
    }

    // total_record_count !== app_processed_records_count → records mismatch
    if (totalRecordCount !== appProcessedRecordsCount) {
      const reason = `Records mismatch after processing (expected: ${totalRecordCount}, processed: ${appProcessedRecordsCount})`;
      logger.warn(`[Queue] Job ${job.id}: ${reason}`);
      await this.setJobFailed(job.id, reason);
      return false;
    }

    // app_fail_reason is set → mark as FAILED
    if (log.app_fail_reason) {
      logger.warn(`[Queue] Job ${job.id}: completed with failures, marking as FAILED.`, {
        failReason: log.app_fail_reason,
      });
      await db.GbqAppS3SyncLogs.update(
        { app_status: 'FAILED', app_ended_at: new Date() },
        { where: { id: job.id } }
      );
      return false;
    }

    return true;
  }

  async setJobFailed(jobId, reason) {
    const { sequelize } = db;
    await db.GbqAppS3SyncLogs.update(
      {
        app_status: 'failed',
        app_ended_at: new Date(),
        app_fail_reason: sequelize.fn(
          'CONCAT',
          sequelize.fn('COALESCE', sequelize.col('app_fail_reason'), ''),
          '\n',
          reason
        ),
        mv_refresh_status: 'skipped',
      },
      { where: { id: jobId } }
    );
  }

  // ------------------------
  // Failure Email Helper
  // ------------------------

  async handleFailureEmail(job) {
    try {
      const logRecord = await db.GbqAppS3SyncLogs.findOne({ where: { id: job.id } });
      const log = logRecord?.toJSON?.() ?? {};

      if (log.app_fail_reason) {
        logger.warn(`[Queue] Job ${job.id} has failure reason. Sending failure alert email.`, {
          processName: job.process_name,
          failReason: log.app_fail_reason,
        });

        await emailService.sendSyncFailureEmail({
          report_key: job.process_name,
          file_prefix: job.file_name_prefix,
          upload_timestamp: job.gbq_start_date ?? null,
          error_reason: log.app_fail_reason,
          record_mismatch: {
            processed: Number(log.app_processed_records_count ?? 0),
            synced: Number(log.app_success_sync_count ?? 0),
            successFiles: Number(log.app_success_file_count ?? 0),
            failedFiles: Number(log.app_fail_file_count ?? 0),
          },
          log_id: job.id,
        });

        logger.info(`[Queue] Failure alert email sent for job ${job.id}`);
      }
    } catch (emailErr) {
      logger.error(`[Queue] Failed to send failure alert email for job ${job.id}`, {
        error: emailErr.message,
        stack: emailErr.stack,
      });
    }
  }

  async handleSuccessEmail(job) {
    try {
      const logRecord = await db.GbqAppS3SyncLogs.findOne({ where: { id: job.id } });
      const log = logRecord?.toJSON?.() ?? {};

      if (log?.app_status?.toLowerCase() === 'completed') {
        // Resolve human-readable report key from site settings mapping
        let reportKey = job.process_name;
        try {
          const settings = await getSiteSettings(['report_schedule_gbq_job_mapping']);
          const rawMapping = settings?.report_schedule_gbq_job_mapping;
          if (rawMapping) {
            const mapping = typeof rawMapping === 'string' ? JSON.parse(rawMapping) : rawMapping;
            const found = Object.entries(mapping).find(([, v]) => v === job.process_name);
            if (found) reportKey = found[0];
          }
        } catch (mapErr) {
          logger.warn(`[Queue] Could not resolve report key from mapping for ${job.process_name}`, {
            error: mapErr.message,
          });
        }

        logger.info(`[Queue] Job ${job.id} completed. Sending success email.`, {
          processName: job.process_name,
          reportKey,
        });

        // Resolve human-readable title from report_master
        let reportTitle = reportKey;
        try {
          const reportRecord = await db.ReportMaster.findOne({ where: { key: reportKey } });
          if (reportRecord?.title) reportTitle = reportRecord.title;
        } catch (titleErr) {
          logger.warn(`[Queue] Could not fetch report title for key ${reportKey}`, {
            error: titleErr.message,
          });
        }

        await emailService.sendSyncSuccessEmail({
          report_title: reportTitle,
          upload_timestamp: new Date(),
        });

        logger.info(`[Queue] Success alert email sent for job ${job.id}`);
      }
    } catch (emailErr) {
      logger.error(`[Queue] Failed to send success alert email for job ${job.id}`, {
        error: emailErr.message,
        stack: emailErr.stack,
      });
    }
  }

  // ------------------------
  // MV Refresh Helper
  // ------------------------

  async handleMvRefresh(job, operation) {
    logger.info(
      `[Queue] ${operation} completed for job ${job.id}. Starting MV refresh for process_name: ${job.process_name}`
    );
    await db.GbqAppS3SyncLogs.update(
      { mv_refresh_status: 'processing' },
      { where: { id: job.id } }
    );
    const mvResult = await refreshMaterializedViewByReportKey(job.process_name);
    if (mvResult.success) {
      logger.info(`[Queue] MV refresh successful after ${operation} for job ${job.id}`, {
        processName: job.process_name,
        recordCount: mvResult.recordCount,
        message: mvResult.message,
      });
      await db.GbqAppS3SyncLogs.update(
        { mv_refresh_status: 'completed' },
        { where: { id: job.id } }
      );
    } else {
      logger.warn(
        `[Queue] MV refresh failed after ${operation} for job ${job.id}, but ${operation} was successful`,
        {
          processName: job.process_name,
          error: mvResult.message,
        }
      );
    }
  }

  // ------------------------
  // DB operations
  // ------------------------

  async fetchNextPending() {
    const nextJob = await fetchPendingProcessToExecute();
    return nextJob;
  }
  async markDone(jobId) {
    await db.GbqAppS3SyncLogs.update(
      {
        app_status: 'COMPLETED',
        app_ended_at: new Date(),
      },
      {
        where: {
          id: jobId,
        },
      }
    );
  }

  async markFailed(jobId, reason) {
    await db.GbqAppS3SyncLogs.update(
      {
        app_status: 'FAILED',
        app_fail_reason: reason,
        app_ended_at: new Date(),
      },
      {
        where: {
          id: jobId,
        },
      }
    );
  }
}

// ✅ Export SINGLE instance (S3ImportQueueService exported for tests to cover singleton path)
const queueService = new S3ImportQueueService();
export default queueService;
export { S3ImportQueueService };
