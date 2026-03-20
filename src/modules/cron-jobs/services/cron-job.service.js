/**
 * Generic Report Archive Service
 * Handles archiving of any report type to its history table
 */
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import { Op } from 'sequelize';
import dayjs from 'dayjs';
import { getReportConfig, REPORT_ARCHIVE_CONFIG } from '../helper/cron-job.helper.js';

/**
 * Archive report rows to history table using optimized Sequelize ORM with streaming batch approach.
 * Generic function that works with any report type based on configuration.
 *
 * @param {Object} options
 * @param {string} options.reportType - Report type identifier (e.g., 'astra_report', 'sample-and-promo-report')
 * @param {Date} [options.cutoffDate] - Optional reference date; defaults to now (current month).
 * @param {string} [options.requestId] - Optional requestId for logging correlation.
 * @param {string} [options.trigger] - 'cron' | 'api' | other (for logging).
 * @returns {Promise<Object>} Archive result with statistics
 */
export const archiveReportMonthEnd = async ({
  reportType,
  cutoffDate,
  requestId,
  trigger = 'cron',
} = {}) => {
  if (!reportType) {
    throw new Error('reportType is required');
  }

  // Get report configuration
  const config = getReportConfig(reportType);
  if (!config) {
    const supportedTypes = Object.keys(REPORT_ARCHIVE_CONFIG).join(', ');
    throw new Error(`Unsupported report type: ${reportType}. Supported types: ${supportedTypes}`);
  }

  const { sourceModel, historyModel, timeKeyField, uniqueKeyFields, batchSize, displayName } =
    config;
  const PROGRESS_LOG_INTERVAL = parseInt(process.env.REPORT_ARCHIVE_PROGRESS_INTERVAL || '10', 10);

  const now = dayjs();
  const referenceDate = cutoffDate ? dayjs(cutoffDate) : now;
  const monthStart = referenceDate.startOf('month');
  const monthEndExclusive = monthStart.add(1, 'month');

  const monthStartDate = monthStart.toDate();
  const effectiveCutoff = monthEndExclusive.toDate();
  const currentMonthLabel = monthStart.format('YYYY-MM');

  // Console output for start
  console.log('\n========================================');
  console.log(` ${displayName.toUpperCase()} ARCHIVE PROCESS STARTED`);
  console.log('========================================');
  console.log(` Report Type: ${reportType}`);
  console.log(` Current Month: ${currentMonthLabel}`);
  console.log(
    ` Date Range: ${monthStart.format('YYYY-MM-DD')} to ${monthEndExclusive.format('YYYY-MM-DD')}`
  );
  console.log(`  Trigger: ${trigger.toUpperCase()}`);
  console.log(` Request ID: ${requestId || 'N/A'}`);
  console.log(`  Method: Streaming Batch Processing`);
  console.log(`  Batch Size: ${batchSize.toLocaleString()} records per batch`);
  console.log(`  Note: Copying to history only - main table data will NOT be deleted`);
  console.log('========================================\n');

  logger.info(`[${displayName}Archive] Archive started`, {
    reportType,
    trigger,
    requestId,
    monthStart: monthStartDate,
    monthEndExclusive: effectiveCutoff,
    currentMonth: currentMonthLabel,
    method: 'streaming_batch',
    batchSize,
    note: 'Copying to history only - main table data will NOT be deleted',
  });

  const startTime = Date.now();
  let totalArchived = 0;
  let batchNumber = 0;
  let lastProcessedTimeKey = null;
  let lastProcessedCursor = null;

  try {
    // Step 1: Get approximate count of records to be archived
    console.log(' [Step 1] Counting total records in date range...');
    const countStartTime = Date.now();

    const totalRecordsInRange = await sourceModel.count({
      where: {
        [timeKeyField]: {
          [Op.gte]: monthStartDate,
          [Op.lt]: effectiveCutoff,
        },
      },
      logging: false,
    });

    const countDuration = ((Date.now() - countStartTime) / 1000).toFixed(2);

    console.log(
      ` [Step 1] Found ${totalRecordsInRange.toLocaleString()} total records in date range (${countDuration}s)`
    );

    if (totalRecordsInRange === 0) {
      console.log('\n========================================');
      console.log(` ${displayName.toUpperCase()} ARCHIVE COMPLETED`);
      console.log('========================================');
      console.log(` Total Records Archived: 0 (no records in date range)`);
      console.log(`  Total Duration: 0s`);
      console.log(` Month: ${currentMonthLabel}`);
      console.log('========================================\n');

      logger.info(`[${displayName}Archive] Archive completed - no records`, {
        reportType,
        trigger,
        requestId,
        totalArchived: 0,
        monthStart: monthStartDate,
        monthEndExclusive: effectiveCutoff,
        currentMonth: currentMonthLabel,
      });

      return {
        reportType,
        totalArchived: 0,
        monthStart: monthStartDate,
        monthEndExclusive: effectiveCutoff,
        currentMonth: currentMonthLabel,
        totalDuration: '0s',
        note: 'No records in date range',
      };
    }

    // Step 2: Streaming batch processing
    console.log(`\n [Step 2] Starting streaming batch archive...`);
    console.log(
      `   Processing ${totalRecordsInRange.toLocaleString()} records in batches of ${batchSize.toLocaleString()}\n`
    );

    const archiveStartTime = Date.now();
    let hasMoreRecords = true;

    // Get schema from model options
    const sourceSchema = sourceModel.options?.schema || 'gg_india_sfe';
    const historySchema = historyModel.options?.schema || 'gg_india_sfe';
    const historyTableName = historyModel.tableName;

    // Build NOT EXISTS subquery conditions dynamically
    // Match the pattern used in astra-report service
    const notExistsConditions = uniqueKeyFields
      .map((field) => {
        // Use model name as table alias (Sequelize convention)
        return `h."${field}" = "${sourceModel.name}"."${field}"`;
      })
      .join(' AND ');

    // Use cursor-based pagination for efficient streaming
    while (hasMoreRecords) {
      batchNumber += 1;
      const batchStartTime = Date.now();

      // Build Sequelize where clause with cursor-based pagination
      const whereConditions = [
        {
          [timeKeyField]: {
            [Op.gte]: monthStartDate,
            [Op.lt]: effectiveCutoff,
          },
        },
        // Optimized NOT EXISTS check using Sequelize literal for subquery
        // db.sequelize.literal(`
        //   NOT EXISTS (
        //     SELECT 1
        //     FROM ${historySchema}.${historyTableName} h
        //     WHERE ${notExistsConditions}
        //   )
        // `),
      ];

      // Add cursor condition for pagination (after first batch)
      if (lastProcessedTimeKey && lastProcessedCursor) {
        const cursorConditions = [];

        // Build cursor based on time key and first unique field
        const firstUniqueField = uniqueKeyFields[0];
        cursorConditions.push({
          [Op.or]: [
            { [timeKeyField]: { [Op.gt]: lastProcessedTimeKey } },
            {
              [Op.and]: [
                { [timeKeyField]: lastProcessedTimeKey },
                { [firstUniqueField]: { [Op.gt]: lastProcessedCursor[firstUniqueField] } },
              ],
            },
          ],
        });

        whereConditions.push(...cursorConditions);
      }

      const baseWhere = {
        [Op.and]: whereConditions,
      };

      // Fetch batch using Sequelize ORM
      const rows = await sourceModel.findAll({
        where: baseWhere,
        order: [
          [timeKeyField, 'ASC'],
          ...uniqueKeyFields.slice(0, 2).map((field) => [field, 'ASC']),
        ],
        limit: batchSize,
        raw: true,
        logging: true,
      });

      if (!rows || rows.length === 0) {
        hasMoreRecords = false;
        if (batchNumber === 1) {
          console.log(
            ` [Batch ${batchNumber}] No new records to archive (all already exist in history)`
          );
        }
        break;
      }

      // Update cursor for next iteration
      const lastRow = rows[rows.length - 1];
      lastProcessedTimeKey = lastRow[timeKeyField];
      lastProcessedCursor = {};
      uniqueKeyFields.slice(0, 2).forEach((field) => {
        lastProcessedCursor[field] = lastRow[field];
      });

      // Insert batch into history table
      const insertStartTime = Date.now();
      await db.sequelize.transaction(async (transaction) => {
        await historyModel.bulkCreate(rows, {
          transaction,
          validate: false,
          logging: false,
          ignoreDuplicates: true,
          returning: false,
          benchmark: false,
        });
      });

      const insertDuration = ((Date.now() - insertStartTime) / 1000).toFixed(2);
      const batchDuration = ((Date.now() - batchStartTime) / 1000).toFixed(2);
      const actualInserted = rows.length; // With NOT EXISTS, all fetched rows should be new
      totalArchived += actualInserted;

      // Progress logging
      const progressPercent =
        totalRecordsInRange > 0 ? ((totalArchived / totalRecordsInRange) * 100).toFixed(2) : '0.00';
      const elapsedTime = ((Date.now() - archiveStartTime) / 1000).toFixed(2);
      const avgRecordsPerSecond =
        totalArchived > 0 && elapsedTime > 0 ? Math.round(totalArchived / elapsedTime) : 0;
      const estimatedRemaining =
        totalRecordsInRange > totalArchived && avgRecordsPerSecond > 0
          ? Math.round((totalRecordsInRange - totalArchived) / avgRecordsPerSecond)
          : 0;

      // Log progress at intervals
      if (batchNumber % PROGRESS_LOG_INTERVAL === 0 || rows.length < batchSize) {
        console.log(
          ` [Batch ${batchNumber}] Processed ${rows.length.toLocaleString()} records (${batchDuration}s)`
        );
        console.log(
          `   └─ Records inserted: ${actualInserted.toLocaleString()} (new records only)`
        );
        console.log(
          `   └─ Total archived: ${totalArchived.toLocaleString()} / ${totalRecordsInRange.toLocaleString()} (${progressPercent}%)`
        );
        console.log(`   └─ Speed: ${avgRecordsPerSecond.toLocaleString()} records/sec`);
        if (estimatedRemaining > 0) {
          const remainingMinutes = Math.floor(estimatedRemaining / 60);
          const remainingSeconds = estimatedRemaining % 60;
          console.log(
            `   └─ Estimated time remaining: ${remainingMinutes > 0 ? `${remainingMinutes}m ` : ''}${remainingSeconds}s`
          );
        }
      }

      logger.info(`[${displayName}Archive] Batch processed`, {
        reportType,
        trigger,
        requestId,
        batchNumber,
        batchSize: rows.length,
        totalArchived,
        totalRecordsInRange,
        progressPercent: parseFloat(progressPercent),
        batchDuration: `${batchDuration}s`,
        insertDuration: `${insertDuration}s`,
        recordsPerSecond: avgRecordsPerSecond,
      });

      // Check if this was the last batch
      if (rows.length < batchSize) {
        hasMoreRecords = false;
      }

      // Allow event loop to process other tasks periodically
      if (batchNumber % 50 === 0) {
        await new Promise((resolve) => setImmediate(resolve));
      }
    }

    const archiveDuration = ((Date.now() - archiveStartTime) / 1000).toFixed(2);

    // Step 3: Verify the insert
    console.log(`\n [Step 3] Verifying archive...`);
    const verifyStartTime = Date.now();

    const verifyCount = await historyModel.count({
      where: {
        [timeKeyField]: {
          [Op.gte]: monthStartDate,
          [Op.lt]: effectiveCutoff,
        },
      },
      logging: false,
    });

    const verifyDuration = ((Date.now() - verifyStartTime) / 1000).toFixed(2);

    console.log(` [Step 3] Verification completed (${verifyDuration}s)`);
    console.log(`   └─ Total records in history for this month: ${verifyCount.toLocaleString()}`);

    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
    const minutes = Math.floor(totalDuration / 60);
    const seconds = (totalDuration % 60).toFixed(2);

    console.log('\n========================================');
    console.log(` ${displayName.toUpperCase()} ARCHIVE COMPLETED`);
    console.log('========================================');
    console.log(` Total Records Archived: ${totalArchived.toLocaleString()}`);
    console.log(` Total Records in History (this month): ${verifyCount.toLocaleString()}`);
    console.log(` Total Batches Processed: ${batchNumber}`);
    console.log(`  Total Duration: ${minutes > 0 ? `${minutes}m ` : ''}${seconds}s`);
    console.log(`  Archive Duration: ${archiveDuration}s`);
    console.log(` Month: ${currentMonthLabel}`);
    console.log(
      `  Performance: ${totalArchived > 0 ? Math.round(totalArchived / archiveDuration).toLocaleString() : 0} records/second`
    );
    console.log(`  Note: Data copied to history table - main table unchanged`);
    console.log('========================================\n');

    logger.info(`[${displayName}Archive] Archive completed successfully`, {
      reportType,
      trigger,
      requestId,
      totalArchived,
      verifyCount,
      batches: batchNumber,
      monthStart: monthStartDate,
      monthEndExclusive: effectiveCutoff,
      currentMonth: currentMonthLabel,
      totalDuration: `${totalDuration}s`,
      archiveDuration: `${archiveDuration}s`,
      recordsPerSecond: totalArchived > 0 ? Math.round(totalArchived / archiveDuration) : 0,
      note: 'Data copied to history table - main table unchanged',
    });

    return {
      reportType,
      totalArchived,
      verifyCount,
      batches: batchNumber,
      monthStart: monthStartDate,
      monthEndExclusive: effectiveCutoff,
      currentMonth: currentMonthLabel,
      totalDuration: `${totalDuration}s`,
      archiveDuration: `${archiveDuration}s`,
      recordsPerSecond: totalArchived > 0 ? Math.round(totalArchived / archiveDuration) : 0,
      note: 'Data copied to history - main table data preserved',
    };
  } catch (error) {
    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log('\n========================================');
    console.log(` ${displayName.toUpperCase()} ARCHIVE FAILED`);
    console.log('========================================');
    console.log(` Error: ${error.message}`);
    console.log(` Records Archived Before Error: ${totalArchived.toLocaleString()}`);
    console.log(` Batches Completed: ${batchNumber}`);
    console.log(`  Duration Before Error: ${totalDuration}s`);
    console.log(` Request ID: ${requestId || 'N/A'}`);
    if (error.stack) {
      console.log(`\n Stack Trace:\n${error.stack}`);
    }
    console.log('========================================\n');

    logger.error(`[${displayName}Archive] Archive failed`, {
      reportType,
      trigger,
      requestId,
      error: error.message,
      stack: error.stack,
      totalArchived,
      batches: batchNumber,
      totalDuration: `${totalDuration}s`,
    });
    throw error;
  }
};
