import express from 'express';
import { getSiteSettingsList } from '../modules/site-settings/controllers/read.controller.js';

const router = express.Router();

router.get('/', getSiteSettingsList);

export default router;
