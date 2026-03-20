import cron from 'node-cron';
import { triggerSyncJob } from '../services/dataSyncTrigger.service.js';
import { env } from '../../../config/env.js';

cron.schedule(
  process.env.GBQ_S3_IMPORT_SCHEDULE || env.GBQ_S3_IMPORT_SCHEDULE || '*/15 * * * *',
  () => {
    try {
      console.log('Import Data From S3 CRON Started');
      triggerSyncJob();
      console.log('Import Data From S3 CRON Ended');
    } catch (ex) {
      console.error('An error occured while executing Import Data From S3 CRON');
    }
  },
  {
    timezone: 'Asia/Kolkata',
  }
);
