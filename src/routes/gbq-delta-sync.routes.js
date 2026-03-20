import express from 'express';
import * as gbqDeltaSyncController from '../modules/gbq-s3-data-sync/controllers/dataSyncTrigger.controller.js';

const router = express.Router();

router.post('/trigger', gbqDeltaSyncController.triggerDeltaSync);
router.post('/test-email', gbqDeltaSyncController.sendTestEmail);
router.post('/generateHashKey', gbqDeltaSyncController.generateHashKey);

export default router;
