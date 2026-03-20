/**
 * Export Job Expiration Service
 * Handles expiration of slow path export jobs that exceed the configured timeout
 */
import db from '../models/index.js';
import { Op } from 'sequelize';
import logger from '../utils/logger.js';
import { getSiteSettings } from '../modules/reports/services/site-settings.service.js';

const { ExportJob } = db;

/**
 * Get expiry timeout in minutes from site_settings
 * @returns {Promise<number>} Timeout in minutes (default: 15)
 */
export const getExpiryTimeoutMinutes = async () => {
  try {
    const siteSettings = await getSiteSettings(['slow_report_expiry_minutes']);
    const timeoutMinutes = parseInt(siteSettings.slow_report_expiry_minutes, 10);
    
    if (isNaN(timeoutMinutes) || timeoutMinutes <= 0) {
      logger.warn('Invalid slow_report_expiry_minutes in site_settings, using default 15', {
        value: siteSettings.slow_report_expiry_minutes,
      });
      return 15;
    }
    
    return timeoutMinutes;
  } catch (error) {
    logger.error('Error fetching expiry timeout from site_settings, using default 15', {
      error: error.message,
    });
    return 15; // Default fallback
  }
};

/**
 * Get cron enabled status from site_settings
 * @returns {Promise<boolean>} True if cron is enabled (default: true)
 */
export const isCronEnabled = async () => {
  try {
    const siteSettings = await getSiteSettings(['slow_report_expiry_cron_enabled']);
    const enabled = siteSettings.slow_report_expiry_cron_enabled;
    
    // Check if enabled (accepts '1', 'true', 'True', etc.)
    return enabled === '1' || enabled === 'true' || enabled === 'True';
  } catch (error) {
    logger.error('Error fetching cron enabled status from site_settings, defaulting to enabled', {
      error: error.message,
    });
    return true; // Default to enabled
  }
};

/**
 * Get cron frequency in minutes from site_settings
 * @returns {Promise<number>} Frequency in minutes (default: 20)
 */
export const getCronFrequencyMinutes = async () => {
  try {
    const siteSettings = await getSiteSettings(['slow_report_expiry_cron_frequency_minutes']);
    const frequencyMinutes = parseInt(siteSettings.slow_report_expiry_cron_frequency_minutes, 10);
    
    if (isNaN(frequencyMinutes) || frequencyMinutes <= 0) {
      logger.warn('Invalid slow_report_expiry_cron_frequency_minutes in site_settings, using default 20', {
        value: siteSettings.slow_report_expiry_cron_frequency_minutes,
      });
      return 20;
    }
    
    return frequencyMinutes;
  } catch (error) {
    logger.error('Error fetching cron frequency from site_settings, using default 20', {
      error: error.message,
    });
    return 20; // Default fallback
  }
};

/**
 * Expire old slow path export jobs that exceed the timeout
 * @returns {Promise<Object>} Result with count of expired jobs
 */
export const expireOldJobs = async () => {
  try {
    // Get expiry timeout
    const timeoutMinutes = await getExpiryTimeoutMinutes();
    
    // Calculate cutoff time (current time - timeout minutes)
    const cutoffTime = new Date();
    cutoffTime.setMinutes(cutoffTime.getMinutes() - timeoutMinutes);
    
    // Find jobs that should be expired:
    // - job_type = 'SLOW'
    // - status is still active (queued, processing, generating_file, running)
    // - created_at is older than cutoff time
    const expiredJobs = await ExportJob.update(
      {
        status: 'expired',
        error_message: `Job expired after ${timeoutMinutes} minutes`,
        updated_at: new Date(),
      },
      {
        where: {
          job_type: 'SLOW',
          status: {
            [Op.in]: ['queued', 'processing', 'generating_file', 'running'],
          },
          created_at: {
            [Op.lt]: cutoffTime,
          },
        },
        returning: true, // Return updated records
      }
    );
    
    const expiredCount = expiredJobs[0]; // Number of rows updated
    
    if (expiredCount > 0) {
      logger.info('Expired slow path export jobs', {
        count: expiredCount,
        timeoutMinutes,
        cutoffTime: cutoffTime.toISOString(),
      });
    }
    
    return {
      success: true,
      expiredCount,
      timeoutMinutes,
      cutoffTime: cutoffTime.toISOString(),
    };
  } catch (error) {
    logger.error('Error expiring old export jobs', {
      error: error.message,
      stack: error.stack,
    });
    return {
      success: false,
      expiredCount: 0,
      error: error.message,
    };
  }
};

