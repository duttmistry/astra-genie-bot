import { Op } from 'sequelize';
import db from '../../../models/index.js';
import queueService from '../queue-manager/s3ImportQueue.service.js';

export const triggerSyncJob = async (logDetails) => {
  try {
    await queueService.trigger();
  } catch (error) {
    console.error('Error trigger sync job manually sync log:', error);
    throw error;
  }
};

export const fetchPendingProcessToExecute = async () => {
  try {
    const recordToProcess = await db.GbqAppS3SyncLogs.findOne({
      where: {
        status: {
          [Op.iLike]: 'completed',
        },
        app_status: {
          [Op.iLike]: 'pending',
        },
      },
      order: [['created_at', 'ASC']],
    });
    return recordToProcess;
  } catch (ex) {
    // PostgreSQL error code 42P01: table does not exist
    const isTableMissing =
      ex.original?.code === '42P01' ||
      ex.parent?.code === '42P01' ||
      ex.original?.message?.includes('does not exist') ||
      ex.message?.includes('does not exist');
    if (isTableMissing) {
      console.warn('GbqAppS3SyncLogs table does not exist, skipping sync.');
      return null;
    }
    console.error('An error occured in fetching record to process');
    throw ex;
  }
};
