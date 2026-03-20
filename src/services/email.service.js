/**
 * Common Email Service
 *
 * All email configuration is read at send-time from the `site_settings` table
 * so changes take effect without a server restart.
 *
 * Site-settings keys used:
 *   smtp_host              - SMTP server hostname
 *   smtp_port              - SMTP port (default 587)
 *   smtp_sender            - Sender / From email address
 *   aws_access_key_email   - SMTP auth username (AWS SES SMTP credential)
 *   aws_secret_key_email   - SMTP auth password (AWS SES SMTP credential)
 *   sender_name            - Display name for the From header
 *   email_alert_recipients - Comma-separated list of alert recipients
 *   send_email_with_iam     - If 'true', use AWS SES with IAM role (no credentials needed, for staging/production)
 *
 * Transport strategy (based on NODE_ENV):
 *   development | test  → Nodemailer SMTP
 *   staging | production | default → AWS SES via IAM Instance / Task Role (no credentials needed)
 *
 * Usage:
 *   import emailService from '../services/email.service.js';
 *   await emailService.sendEmail({ to, subject, html, text });
 *   await emailService.sendSyncFailureEmail({ report_key, upload_timestamp, error_reason, record_mismatch, file_prefix });
 */

import nodemailer from 'nodemailer';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import ejs from 'ejs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import { getSiteSettings } from '../modules/reports/services/site-settings.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const TEMPLATES_DIR = join(__dirname, '../email-templates');

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

const getCurrentEnv = () => process.env.NODE_ENV || env.NODE_ENV || 'development';

/** Site-settings keys required for email. */
const EMAIL_SETTINGS_KEYS = [
  'smtp_host',
  'smtp_port',
  'smtp_sender',
  'aws_access_key_email',
  'aws_secret_key_email',
  'sender_name',
  'email_alert_recipients',
  'send_email_with_iam',
  'mv_refresh_email_recipients'
];

/**
 * Fetch all email-related settings from site_settings in one query.
 * Returns a plain key→value map (missing keys will be undefined).
 */
const loadEmailSettings = async () => {
  try {
    const settingsMap = await getSiteSettings(EMAIL_SETTINGS_KEYS);
    return settingsMap;
  } catch (err) {
    logger.error('[EmailService] Failed to load email settings from site_settings', {
      error: err.message,
    });
    return {};
  }
};

const parseRecipients = (raw) =>
  (raw || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

const formatEmailTimestamp = (value) => {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const parts = formatter.formatToParts(date);
  const map = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));

  return `${map.day}/${map.month}/${map.year}, ${map.hour}:${map.minute}:${map.second} ${String(map.dayPeriod || '').toUpperCase()}`.trim();
};

// ─────────────────────────────────────────────
// HTML Template – Sync Failure Alert
// ─────────────────────────────────────────────

/**
 * Renders the sync-failure HTML email via the EJS template.
 *
 * @param {object} params
 * @param {string} params.report_key          - e.g. 'astra_report'
 * @param {string} [params.file_prefix]       - S3 prefix / file path that was being processed
 * @param {string} [params.upload_timestamp]  - ISO timestamp string
 * @param {string} [params.error_reason]      - Error message / stack summary
 * @param {object} [params.record_mismatch]   - { toInsert, inserted, toDelete, deleted }
 * @param {number} [params.log_id]            - GbqDeltaSyncTriggerLogs row id
 * @returns {Promise<string>} Rendered HTML string
 */
const buildSyncFailureHtml = async ({
  report_key,
  file_prefix,
  upload_timestamp,
  error_reason,
  record_mismatch,
  log_id,
}) => {
  const environment = getCurrentEnv().toUpperCase();
  const timestamp = formatEmailTimestamp(upload_timestamp);
  const triggeredAt = formatEmailTimestamp(new Date());

  return ejs.renderFile(
    join(TEMPLATES_DIR, 'sync-failure.ejs'),
    { environment, timestamp, triggeredAt, log_id, report_key, file_prefix, error_reason, record_mismatch },
    { async: true },
  );
};

const buildSyncSuccessHtml = async ({
  report_title,
  upload_timestamp,
}) => {
  const timestamp = formatEmailTimestamp(upload_timestamp);

  return ejs.renderFile(
    join(TEMPLATES_DIR, 'sync-success.ejs'),
    { timestamp, report_title },
    { async: true },
  );
};

/**
 * Plain-text fallback for the failure email.
 */
const buildSyncFailureText = ({
  report_key,
  file_prefix,
  upload_timestamp,
  error_reason,
  record_mismatch,
  log_id,
}) => {
  const timestamp = formatEmailTimestamp(upload_timestamp);
  const lines = [
    '=== GBQ → App Delta Sync FAILED ===',
    '',
    `Log ID          : ${log_id ?? '—'}`,
    `Report Key      : ${report_key ?? '—'}`,
    `S3 File Prefix  : ${file_prefix ?? '—'}`,
    `Upload Timestamp: ${timestamp}`,
    '',
    '--- Error ---',
    error_reason ?? 'No error reason provided.',
    '',
  ];

  if (record_mismatch) {
    lines.push('--- Record Statistics ---');
    lines.push(`Processed Records   : ${record_mismatch.processed ?? '—'}`);
    lines.push(`Synced Records      : ${record_mismatch.synced ?? '—'}`);
    lines.push(`Success Files       : ${record_mismatch.successFiles ?? '—'}`);
    lines.push(`Failed Files        : ${record_mismatch.failedFiles ?? '—'}`);
  }

  lines.push('', '---', 'Automated alert from Astra Genie Bot.');
  return lines.join('\n');
};

const buildSyncSuccessText = ({
  report_title,
  upload_timestamp,
}) => {
  const timestamp = formatEmailTimestamp(upload_timestamp);
  const lines = [
    `The ${report_title ?? 'Report'} report's data has been successfully refreshed on ${timestamp}.`,
    '',
    'This is an automated notification. No further action is required.',
    '---',
    'Astra Genie Bot',
  ];

  return lines.join('\n');
};

// ─────────────────────────────────────────────
// Email Service Class (singleton)
// ─────────────────────────────────────────────

class EmailService {
  constructor() {
    if (EmailService._instance) {
      return EmailService._instance;
    }
    EmailService._instance = this;
  }

  // ─────────────────────────────────────────────
  // Core send method
  // ─────────────────────────────────────────────

  /**
   * Send a generic email.
   * Configuration (transport, credentials, sender) is read fresh from
   * site_settings on every call so runtime changes take effect immediately.
   *
   * @param {object}          params
   * @param {string|string[]} params.to      - Recipient address(es)
   * @param {string}          params.subject - Email subject
   * @param {string}          params.html    - HTML body
   * @param {string}          [params.text]  - Plain-text fallback
   * @returns {Promise<{success: boolean, messageId: string|null}>}
   */
  async sendEmail({ to, subject, html, text }) {
    // ── Load settings from site_settings ──────────────────────────────
    const settings = await loadEmailSettings();

    let recipients;
    if (to) {
      recipients = Array.isArray(to) ? to.filter(Boolean) : [to];
    } else {
      recipients = parseRecipients(settings.email_alert_recipients);
    }

    if (!recipients.length) {
      logger.warn('[EmailService] sendEmail called with no recipients – skipping.', { subject });
      return { success: false, messageId: null };
    }

    const senderName   = settings.sender_name   || 'Astra Genie Bot';
    const senderEmail  = settings.smtp_sender   || '';
    const from         = senderEmail ? `${senderName} <${senderEmail}>` : senderName;
    const sendEmailWithIAM = Number(settings.send_email_with_iam) === 1;

    const nodeEnv = getCurrentEnv();
    const isDev   = nodeEnv === 'development' || nodeEnv === 'test';

    try {
      if (isDev && !sendEmailWithIAM) {
        // ── SMTP ──────────────────────────────────────────
        const transporter = nodemailer.createTransport({
          host: settings.smtp_host,
          port: parseInt(settings.smtp_port) || 587,
          secure: (parseInt(settings.smtp_port) || 587) === 465, // true only for port 465 (TLS); false = STARTTLS
          auth: {
            user: settings.aws_access_key_email,
            pass: settings.aws_secret_key_email,
          },
        });

        logger.info('[EmailService] Sending via SMTP', { host: settings.smtp_host, port: settings.smtp_port, from, env: nodeEnv });

        const info = await transporter.sendMail({
          from,
          to: recipients.join(', '),
          subject,
          html,
          text: text || subject,
        });

        logger.info('[EmailService] Email sent via SMTP', { messageId: info.messageId, subject, to: recipients });
        return { success: true, messageId: info.messageId };

      } else {
        // ── AWS SES (staging / production / UAT) via IAM role ───────────
        // Credentials are resolved automatically from the EC2 / ECS
        // instance/task IAM role — no keys stored anywhere in the app.
        const region = process.env.AWS_REGION || env.AWS_REGION || 'ap-south-1';
        logger.info('[EmailService] Sending via SES with IAM role', { region, env: nodeEnv });

        const sesClient = new SESClient({ region });

        const command = new SendEmailCommand({
          Source: from,
          Destination: { ToAddresses: recipients },
          Message: {
            Subject: { Data: subject, Charset: 'UTF-8' },
            Body: {
              Html: { Data: html, Charset: 'UTF-8' },
              Text: { Data: text || subject, Charset: 'UTF-8' },
            },
          },
        });

        const response = await sesClient.send(command);
        logger.info('[EmailService] Email sent via SES', { messageId: response.MessageId, subject, to: recipients });
        return { success: true, messageId: response.MessageId };
      }
    } catch (err) {
      logger.error('[EmailService] Failed to send email', { error: err.message, subject, to: recipients });
      // Never rethrow — email failures must not crash the sync process
      return { success: false, messageId: null, error: err.message };
    }
  }

  // ─────────────────────────────────────────────
  // Domain-specific helpers
  // ─────────────────────────────────────────────

  /**
   * Send a sync-failure alert email.
   *
   * @param {object} params
   * @param {string}  params.report_key         - Report key (e.g. 'astra_report')
   * @param {string}  [params.file_prefix]      - S3 file prefix being processed
   * @param {string}  [params.upload_timestamp] - ISO timestamp
   * @param {string}  [params.error_reason]     - Error message
   * @param {object}  [params.record_mismatch]  - { toInsert, inserted, toDelete, deleted }
   * @param {number}  [params.log_id]           - GbqDeltaSyncTriggerLogs id
   * @param {string|string[]} [params.to]       - Override default recipients
   */
  async sendSyncFailureEmail({
    report_key,
    file_prefix,
    upload_timestamp,
    error_reason,
    record_mismatch,
    log_id,
    to,
  }) {
    // Load recipients from site_settings unless explicitly overridden
    let recipients;
    if (to) {
      recipients = Array.isArray(to) ? to : [to];
    } else {
      const settings = await loadEmailSettings();
      recipients = parseRecipients(settings.email_alert_recipients);
    }

    if (!recipients.length) {
      logger.warn(
        '[EmailService] sendSyncFailureEmail: no recipients configured. ' +
        'Set email_alert_recipients in site_settings.'
      );
      return { success: false };
    }

    const subject = `GBQ Delta Sync Report – ${report_key ?? 'unknown'}`;
    const html = await buildSyncFailureHtml({
      report_key,
      file_prefix,
      upload_timestamp,
      error_reason,
      record_mismatch,
      log_id,
    });
    const text = buildSyncFailureText({
      report_key,
      file_prefix,
      upload_timestamp,
      error_reason,
      record_mismatch,
      log_id,
    });

    return this.sendEmail({ to: recipients, subject, html, text });
  }

  async sendSyncSuccessEmail({
    report_title,
    upload_timestamp,
    to,
  }) {
    // Load recipients from site_settings unless explicitly overridden
    let recipients;
    if (to) {
      recipients = Array.isArray(to) ? to : [to];
    } else {
      const settings = await loadEmailSettings();
      recipients = parseRecipients(settings.mv_refresh_email_recipients);
    }

    if (!recipients.length) {
      logger.warn(
        '[EmailService] sendSyncSuccessEmail: no recipients configured. ' +
        'Set mv_refresh_email_recipients in site_settings.'
      );
      return { success: false };
    }

    const formatted = upload_timestamp
      ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' })
          .format(new Date(upload_timestamp)).replace(/\//g, '-')
      : '';
    const subject = `${report_title ?? 'Report'} has been refreshed successfully${formatted ? ' | ' + formatted : ''}`;
    const html = await buildSyncSuccessHtml({ report_title, upload_timestamp });
    const text = buildSyncSuccessText({ report_title, upload_timestamp });

    return this.sendEmail({ to: recipients, subject, html, text });
  }
}

// Export a single shared instance
const emailService = new EmailService();
export default emailService;
