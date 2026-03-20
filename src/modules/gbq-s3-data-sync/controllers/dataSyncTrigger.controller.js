import { triggerSyncJob } from '../services/dataSyncTrigger.service.js';
import emailService from '../../../services/email.service.js';
import logger from '../../../utils/logger.js';
import { cronCoreLogic } from '../crons/uploadDeltaDataGbq.crons.js';
//#region [Delta Sync Log]
export const triggerDeltaSync = async (req, res) => {
  try {
    triggerSyncJob();
    return res.status(200).json({
      status: '200',
      success: true,
      message: 'GBQ_App_S3 Sync Job Manually triggered successfully.',
    });
  } catch (ex) {
    console.error('Error trigger sync job manually sync log:', ex);
    res.status(500).json({
      status: '500',
      success: true,
      message: 'Internal Server : Error Occured while trigger GBQ_App_S3 Sync Job Manually',
    });
  }
};
//#endregion

//#region [Test Email]
export const sendTestEmail = async (req, res) => {
  try {
    const result = await emailService.sendEmail({
      subject: '[Test] Astra Genie Bot – Email Service Check',
      html: `
        <h2>Email Service Test</h2>
        <p>This is a test email triggered manually via the <code>/test-email</code> endpoint.</p>
        <p><strong>Timestamp:</strong> ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
        <p>If you received this, the email service is configured correctly.</p>
      `,
      text: `Email Service Test\n\nTimestamp: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}\n\nIf you received this, the email service is configured correctly.`,
    });

    if (result.success) {
      logger.info('[test-email] Test email sent successfully', { messageId: result.messageId });
      return res.status(200).json({
        status: '200',
        success: true,
        message: 'Test email sent successfully.',
        data: { messageId: result.messageId },
      });
    }

    return res.status(500).json({
      status: '500',
      success: false,
      message:
        'Email was not sent. Check SMTP/SES configuration and email_alert_recipients in site settings.',
    });
  } catch (err) {
    logger.error('[test-email] Failed to send test email', {
      error: err.message,
      stack: err.stack,
    });
    return res.status(500).json({
      status: '500',
      success: false,
      message: err.message,
    });
  }
};
//#endregion

//#region [HashKey Generation]
export const generateHashKey = (req, res) => {
  try {
    cronCoreLogic();
    return res.status(200).json({
      status: '200',
      success: true,
      message: 'Hashkey Generation Started Successfully',
    });
  } catch (ex) {
    console.error('Error trigger trigger hashkey generation manually:', ex);
    res.status(500).json({
      status: '500',
      success: true,
      message: 'Internal Server : Error Occured while trigger Hashkey generation',
    });
  }
};
//#endregion
