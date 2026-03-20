import { BigQuery } from '@google-cloud/bigquery';
import logger from '../utils/logger.js';
// import { getSiteSettings } from '../modules/site-settings/services/site-setting.service.js';

/**
 * Create a BigQuery client using either:
 * - GOOGLE_APPLICATION_CREDENTIALS (JSON file path), or
 * - GBQ_SERVICE_ACCOUNT_JSON (full JSON string in env)
 */

const loadDailyCallGbqConfig = async () => {
  // Site settings lookup is currently disabled for this client bootstrap path.
  const daily_call_gbq_service_account_json = process.env.GBQ_SERVICE_ACCOUNT_JSON || null;
  console.log('daily_call_gbq_service_account_json: ', daily_call_gbq_service_account_json);
  return {
    serviceAccountJson: daily_call_gbq_service_account_json,
  };
};

export const createBigQueryClient = async () => {
  try {
    const { serviceAccountJson: json } = await loadDailyCallGbqConfig();

    if (json) {
      const parsed = JSON.parse(json);
      const { project_id: projectId, client_email, private_key } = parsed;

      if (!projectId || !client_email || !private_key) {
        throw new Error('GBQ_SERVICE_ACCOUNT_JSON is missing required fields');
      }

      return new BigQuery({
        projectId,
        credentials: {
          client_email,
          private_key,
        },
      });
    }

    // Fallback: let Google SDK use GOOGLE_APPLICATION_CREDENTIALS or default ADC
    return new BigQuery();
  } catch (err) {
    logger.error('Failed to create BigQuery client', { error: err?.message });
    throw err;
  }
};

const bigQueryClient = await createBigQueryClient();

export default bigQueryClient;
