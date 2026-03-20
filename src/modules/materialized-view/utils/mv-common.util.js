/**
 * Common utility functions for Materialized View services
 * Shared functions used across different report materialized view services
 */

import { sequelize } from '../../../config/database.js';
import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';

//#region [UPDATE LAST GBQ SYNC DATE]

/**
 * Update last_gbq_data_sync_date in report_master table
 * Gets the most recent created_at from the specified table (ordered DESC)
 * and updates the corresponding record in report_master
 *
 * @param {string} tableName - Name of the source table (e.g., 'astra_report', 'sample_and_promo_report')
 * @param {string} reportKey - Report key in report_master table (e.g., 'astra_report', 'sample-and-promo-report')
 * @returns {Promise<void>}
 */
export const updateLastGbqSyncDate = async (tableName, reportKey) => {
  try {
    // Validate inputs
    if (!tableName || typeof tableName !== 'string') {
      logger.warn('Invalid tableName provided to updateLastGbqSyncDate', { tableName });
      return;
    }

    if (!reportKey || typeof reportKey !== 'string') {
      logger.warn('Invalid reportKey provided to updateLastGbqSyncDate', { reportKey });
      return;
    }

    // Sanitize table name to prevent SQL injection
    // Only allow alphanumeric and underscore characters
    const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
    if (sanitizedTableName !== tableName) {
      logger.error('Invalid table name format, contains unsafe characters', { tableName });
      return;
    }

    // Get the most recent created_at from the specified table (ordered DESC, first record)
    // Try created_at first, if not available, try time_key as fallback
    let results = await sequelize.query(
      `
      SELECT created_at
      FROM gg_india_sfe.${sanitizedTableName}
      WHERE created_at IS NOT NULL
      ORDER BY created_at DESC
      LIMIT 1
    `,
      {
        type: sequelize.QueryTypes.SELECT,
      }
    );

    // If no created_at found, try time_key as fallback
    if (!results || results.length === 0 || !results[0] || !results[0].created_at) {
      results = await sequelize.query(
        `
        SELECT time_key as created_at
        FROM gg_india_sfe.${sanitizedTableName}
        WHERE time_key IS NOT NULL
        ORDER BY time_key DESC
        LIMIT 1
      `,
        {
          type: sequelize.QueryTypes.SELECT,
        }
      );
    }

    if (!results || results.length === 0 || !results[0] || !results[0].created_at) {
      logger.warn('No date found in table to update last_gbq_data_sync_date', {
        tableName: sanitizedTableName,
        reportKey,
      });
      return;
    }

    const lastSyncDate = results[0].created_at;

    // Update report_master table for the specified report
    const reportRecord = await db.ReportMaster.findOne({
      where: {
        key: reportKey,
      },
    });

    if (!reportRecord) {
      logger.warn('Report not found in report_master table', {
        reportKey,
        tableName: sanitizedTableName,
      });
      return;
    }

    await reportRecord.update({
      last_gbq_data_sync_date: lastSyncDate,
    });

    logger.info('Updated last_gbq_data_sync_date in report_master', {
      report_key: reportKey,
      table_name: sanitizedTableName,
      last_sync_date: lastSyncDate,
    });
  } catch (error) {
    logger.error('Error updating last_gbq_data_sync_date', {
      tableName,
      reportKey,
      error: error.message,
      stack: error.stack,
    });
    // Don't throw - allow materialized view creation to continue even if update fails
  }
};

//#endregion [UPDATE LAST GBQ SYNC DATE]
