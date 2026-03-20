import { errorResponse, successResponse } from '../../../utils/response.js';
import { getSiteSettings } from '../services/site-setting.service.js';

export const getSiteSettingsList = async (req, res) => {
  try {
    const keys = req.headers.keys ? req.headers.keys.split(',') : [];
    const siteSettings = await getSiteSettings(keys);
    return successResponse(res, siteSettings, 200, req.requestId, req);
  } catch (error) {
    return errorResponse(res, error.message, 500, 'INTERNAL_ERROR', req.requestId, req);
  }
};
