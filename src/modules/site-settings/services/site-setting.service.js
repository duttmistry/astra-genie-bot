import db from '../../../models/index.js';
export const getSiteSettings = async (keys) => {
  try {
    if (keys.length > 0) {
      const siteSettings = await db.SiteSetting.findAll({ where: { key: keys } });
      return { data: siteSettings };
    } else {
      const siteSettings = await db.SiteSetting.findAll();
      return { data: siteSettings };
    }
  } catch (error) {
    return { error: error.message, data: [] };
  }
};
