import { Op } from 'sequelize';
import db from '../../../models/index.js';
import { emailWhere, normalizeEmail } from '../../../utils/astra-report.util.js';
import logger from '../../../utils/logger.js';

export const getPositionFromEmail = async (email) => {
  try {
    const normalizedEmail = normalizeEmail(email);

    /* ------------------------------------------------------------------ */
    /* 1️⃣ Fetch user row (SINGLE QUERY)                                   */
    /* ------------------------------------------------------------------ */

    const userDetail = await db.PCHierarchy.findOne({
      where: {
        [Op.or]: [
          emailWhere('PSR_EMAIL_ID', normalizedEmail),
          emailWhere('ASM_EMAIL_ID', normalizedEmail),
          emailWhere('RSM_EMAIL_ID', normalizedEmail),
          emailWhere('SM_EMAIL_ID', normalizedEmail),
          emailWhere('NSM_EMAIL_ID', normalizedEmail),
          emailWhere('DH_EMAIL_ID', normalizedEmail),
          emailWhere('VH_EMAIL_ID', normalizedEmail),
          emailWhere('IH_EMAIL_ID', normalizedEmail),
        ],
      },
      raw: true,
    });

    if (!userDetail) throw new Error('User not found in hierarchy');

    /* ------------------------------------------------------------------ */
    /* 2️⃣ Detect role (Hierarchy: IH=>VH=>DH=>NSM=>SM=>RSM=>ASM=>TM)      */
    /* ------------------------------------------------------------------ */

    const roleMap = [
      ['PSR', 'psr_email_id'],
      ['ASM', 'asm_email_id'],
      ['RSM', 'rsm_email_id'],
      ['SM', 'sm_email_id'],
      ['NSM', 'nsm_email_id'],
      ['DH', 'dh_email_id'],
      ['VH', 'vh_email_id'],
      ['IH', 'ih_email_id'],
    ];

    const roleEntry = roleMap.find(([, col]) => userDetail[col]?.toLowerCase() === normalizedEmail);

    if (!roleEntry) throw new Error('Role not identified');

    const role = roleEntry[0];
    const response = { role };

    return response;
  } catch (error) {
    logger.error('Error getting position codes', error);
    throw error;
  }
};
