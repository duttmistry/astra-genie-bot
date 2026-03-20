/**
 * Generic Report Archive Cron Job Factory
 * Creates cron jobs for any report type
 */
import nodeCron from 'node-cron';
import logger from '../../../utils/logger.js';
import { getReportConfig } from '../helper/cron-job.helper.js';
import { archiveReportMonthEnd } from '../services/cron-job.service.js';

/**
 * Create a cron job for a specific report type
 * @param {string} reportType - Report type identifier
 * @param {Object} options - Optional cron configuration
 * @param {string} [options.cronTime] - Custom cron schedule (overrides config)
 * @param {string} [options.timeZone] - Timezone for cron (default: Asia/Kolkata)
 * @returns {Object} Cron job instance
 */
export const createReportArchiveCron = (reportType, options = {}) => {
  const config = getReportConfig(reportType);
  if (!config) {
    throw new Error(`Unsupported report type: ${reportType}`);
  }

  const { displayName, cronSchedule } = config;
  const cronTime = options.cronTime || cronSchedule;
  const timeZone = options.timeZone || 'Asia/Kolkata';
  const jobName = `archive-${reportType}-month-end`;

  const job = nodeCron.schedule(
    cronTime,
    async () => {
      logger.info(`[${displayName}Archive] Cron trigger received`, {
        reportType,
        jobName,
        cronTime,
        timeZone,
        trigger: 'cron',
      });

      try {
        const result = await archiveReportMonthEnd({
          reportType,
          trigger: 'cron',
        });

        logger.info(`[${displayName}Archive] Cron job completed successfully`, {
          reportType,
          jobName,
          ...result,
        });
      } catch (error) {
        logger.error(`[${displayName}Archive] Cron job failed`, {
          reportType,
          jobName,
          error: error.message,
          stack: error.stack,
        });
      }
    },
    { timezone: timeZone }
  );

  logger.info(`[${displayName}Archive] Cron scheduled`, {
    reportType,
    jobName,
    cronTime,
    timeZone,
  });

  return job;
};
