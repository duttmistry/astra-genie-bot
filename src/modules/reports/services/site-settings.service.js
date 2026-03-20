import logger from '../../../utils/logger.js';
import db from '../../../models/index.js';
import { Op } from 'sequelize';

const GBQ_TRIGGER_KEYS = [
  'mv_gbq_trigger_cron_enabled',
  'mv_gbq_trigger_job_config',
  'mv_gbq_trigger_job_name',
  'mv_gbq_trigger_interval_minutes',
];

export const getSiteSettings = async (keys) => {
  const isGbqTriggerRequest = Array.isArray(keys) && keys.some((k) => GBQ_TRIGGER_KEYS.includes(k));
  try {
    logger.info('Fetching site settings from database', {
      keys: Array.isArray(keys) ? keys : [],
      gbq_trigger_request: isGbqTriggerRequest,
    });
    const settings = await db.SiteSetting.findAll({
      where: {
        key: { [Op.in]: keys },
      },
    });
    const settingsMap = {};
    settings.forEach((setting) => {
      settingsMap[setting.key] = setting.value;
    });
    if (isGbqTriggerRequest) {
      const enabled = settingsMap.mv_gbq_trigger_cron_enabled;
      const intervalRaw = settingsMap.mv_gbq_trigger_interval_minutes;
      let intervalMinutes = null;
      const n = parseInt(intervalRaw, 10);
      if (Number.isFinite(n) && n >= 1 && n <= 59) intervalMinutes = n;
      logger.info('Fetched GBQ trigger site_settings', {
        mv_gbq_trigger_cron_enabled: String(enabled ?? ''),
        mv_gbq_trigger_interval_minutes: intervalMinutes ?? intervalRaw ?? '',
        keys_fetched: Object.keys(settingsMap),
      });
    }
    return settingsMap;
  } catch (error) {
    logger.error('Error fetching site settings', {
      error: error.message,
      stack: error.stack,
      keys: Array.isArray(keys) ? keys : [],
    });
    throw error;
  }
};
