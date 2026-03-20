import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/services/email.service.js';

describe('email.service', () => {
  let createTransportMock;
  let sendMailMock;
  let SESClientMock;
  let sesSendMock;
  let SendEmailCommandMock;
  let renderFileMock;
  let getSiteSettingsMock;
  let loggerMock;

  /**
   * @param {object} [options]
   * @param {Record<string, string|undefined>} [options.env] - merged onto default env mock
   * @param {Record<string, string|undefined>} [options.envBase] - replaces default env mock entirely
   */
  const importModule = async (options = {}) => {
    jest.resetModules();

    sendMailMock = jest.fn();
    createTransportMock = jest.fn(() => ({ sendMail: sendMailMock }));
    sesSendMock = jest.fn();
    SESClientMock = jest.fn(() => ({ send: sesSendMock }));
    SendEmailCommandMock = jest.fn((input) => ({ input }));
    renderFileMock = jest.fn().mockResolvedValue('<html>rendered</html>');
    getSiteSettingsMock = jest.fn();
    loggerMock = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const defaultEnvBase = {
      NODE_ENV: 'development',
      AWS_REGION: 'ap-south-1',
    };
    const envForMock = options.envBase
      ? { ...options.envBase, ...options.env }
      : { ...defaultEnvBase, ...options.env };

    jest.unstable_mockModule('nodemailer', () => ({
      default: { createTransport: createTransportMock },
    }));
    jest.unstable_mockModule('@aws-sdk/client-ses', () => ({
      SESClient: SESClientMock,
      SendEmailCommand: SendEmailCommandMock,
    }));
    jest.unstable_mockModule('ejs', () => ({
      default: { renderFile: renderFileMock },
    }));
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));
    jest.unstable_mockModule(
      '../../../src/modules/reports/services/site-settings.service.js',
      () => ({
        getSiteSettings: getSiteSettingsMock,
      })
    );
    jest.unstable_mockModule('../../../src/config/env.js', () => ({
      env: envForMock,
    }));

    return import(MODULE_PATH);
  };

  test('sends via SMTP in development/test when IAM is disabled', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_host: 'smtp.test',
      smtp_port: '587',
      smtp_sender: 'sender@test.com',
      aws_access_key_email: 'user',
      aws_secret_key_email: 'pass',
      sender_name: 'Bot',
      send_email_with_iam: '0',
    });
    sendMailMock.mockResolvedValueOnce({ messageId: 'smtp-1' });

    const result = await emailService.sendEmail({
      to: ['a@test.com', null, 'b@test.com'],
      subject: 'Hello',
      html: '<b>Hi</b>',
      text: 'Hi',
    });

    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.test',
        port: 587,
        secure: false,
      })
    );
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Bot <sender@test.com>',
        to: 'a@test.com, b@test.com',
        subject: 'Hello',
      })
    );
    expect(result).toEqual({ success: true, messageId: 'smtp-1' });
  });

  test('sends via SES when not in dev or IAM is enabled', async () => {
    process.env.NODE_ENV = 'production';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_sender: 'sender@test.com',
      sender_name: 'Bot',
      send_email_with_iam: '1',
    });
    sesSendMock.mockResolvedValueOnce({ MessageId: 'ses-1' });

    const result = await emailService.sendEmail({
      to: 'a@test.com',
      subject: 'SES',
      html: '<b>SES</b>',
    });

    expect(SESClientMock).toHaveBeenCalledWith({ region: 'ap-south-1' });
    expect(SendEmailCommandMock).toHaveBeenCalled();
    expect(sesSendMock).toHaveBeenCalled();
    expect(result).toEqual({ success: true, messageId: 'ses-1' });
  });

  test('returns false when there are no recipients and settings lookup failure is handled', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockRejectedValueOnce(new Error('settings failed'));

    const result = await emailService.sendEmail({
      subject: 'No Recipients',
      html: '<b>none</b>',
    });

    expect(result).toEqual({ success: false, messageId: null });
    expect(loggerMock.error).toHaveBeenCalledWith(
      '[EmailService] Failed to load email settings from site_settings',
      { error: 'settings failed' }
    );
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  test('sendEmail uses subject as text when text omitted (SMTP and SES)', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_host: 'smtp.test',
      smtp_port: '587',
      smtp_sender: 'sender@test.com',
      aws_access_key_email: 'user',
      aws_secret_key_email: 'pass',
      sender_name: 'Bot',
      send_email_with_iam: '0',
    });
    sendMailMock.mockResolvedValueOnce({ messageId: 'smtp-t' });
    await emailService.sendEmail({
      to: 'a@test.com',
      subject: 'SubjectOnly',
      html: '<b>x</b>',
    });
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'SubjectOnly' })
    );

    process.env.NODE_ENV = 'production';
    const { default: emailServiceSes } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_sender: 'sender@test.com',
      sender_name: 'Bot',
      send_email_with_iam: '1',
    });
    sesSendMock.mockResolvedValueOnce({ MessageId: 'ses-t' });
    await emailServiceSes.sendEmail({
      to: 'b@test.com',
      subject: 'SesSubject',
      html: '<b>y</b>',
    });
    expect(SendEmailCommandMock).toHaveBeenCalled();
    const cmdArg = SendEmailCommandMock.mock.calls.at(-1)[0];
    expect(cmdArg.Message.Body.Text.Data).toBe('SesSubject');
  });

  test('SMTP send uses default sender label and port when settings omit them', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_host: 'smtp.test',
      smtp_port: '',
      smtp_sender: '',
      aws_access_key_email: 'user',
      aws_secret_key_email: 'pass',
      sender_name: '',
      send_email_with_iam: '0',
    });
    sendMailMock.mockResolvedValueOnce({ messageId: 'smtp-d' });
    await emailService.sendEmail({
      to: 'a@test.com',
      subject: 'Hi',
      html: '<b>Hi</b>',
    });
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Astra Genie Bot',
        to: 'a@test.com',
      })
    );
    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false })
    );
  });

  test('getCurrentEnv falls back to env config and then development', async () => {
    const prevNode = process.env.NODE_ENV;
    try {
      delete process.env.NODE_ENV;
      const { default: emailStaging } = await importModule({
        envBase: { NODE_ENV: 'staging', AWS_REGION: 'ap-south-1' },
      });
      getSiteSettingsMock.mockResolvedValueOnce({
        smtp_sender: 's@test.com',
        sender_name: 'Bot',
        send_email_with_iam: '1',
      });
      sesSendMock.mockResolvedValueOnce({ MessageId: 'ses-stg' });
      await emailStaging.sendEmail({
        to: 'a@test.com',
        subject: 'S',
        html: '<p/>',
      });
      expect(SESClientMock).toHaveBeenCalled();

      delete process.env.NODE_ENV;
      const { default: emailDevFallback } = await importModule({
        envBase: { AWS_REGION: 'ap-south-1' },
      });
      getSiteSettingsMock.mockResolvedValueOnce({
        smtp_host: 'smtp.test',
        smtp_port: '587',
        smtp_sender: 'sender@test.com',
        aws_access_key_email: 'user',
        aws_secret_key_email: 'pass',
        sender_name: 'Bot',
        send_email_with_iam: '0',
      });
      sendMailMock.mockResolvedValueOnce({ messageId: 'smtp-devfb' });
      await emailDevFallback.sendEmail({
        to: 'a@test.com',
        subject: 'D',
        html: '<p/>',
      });
      expect(createTransportMock).toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prevNode;
    }
  });

  test('SES uses ap-south-1 when AWS_REGION is unset on process and env', async () => {
    const prevNode = process.env.NODE_ENV;
    const prevAws = process.env.AWS_REGION;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.AWS_REGION;
      const { default: emailService } = await importModule({
        envBase: { NODE_ENV: 'production' },
      });
      getSiteSettingsMock.mockResolvedValueOnce({
        smtp_sender: 'sender@test.com',
        sender_name: 'Bot',
        send_email_with_iam: '1',
      });
      sesSendMock.mockResolvedValueOnce({ MessageId: 'ses-reg' });
      await emailService.sendEmail({
        to: 'a@test.com',
        subject: 'R',
        html: '<p/>',
      });
      expect(SESClientMock).toHaveBeenCalledWith({ region: 'ap-south-1' });
    } finally {
      process.env.NODE_ENV = prevNode;
      if (prevAws === undefined) delete process.env.AWS_REGION;
      else process.env.AWS_REGION = prevAws;
    }
  });

  test('returns failure object when SMTP send fails', async () => {
    process.env.NODE_ENV = 'test';
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      smtp_host: 'smtp.test',
      smtp_port: '465',
      smtp_sender: 'sender@test.com',
      aws_access_key_email: 'user',
      aws_secret_key_email: 'pass',
      sender_name: 'Bot',
      send_email_with_iam: '0',
    });
    sendMailMock.mockRejectedValueOnce(new Error('smtp failed'));

    const result = await emailService.sendEmail({
      to: 'a@test.com',
      subject: 'Fail',
      html: '<b>Fail</b>',
    });

    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        secure: true,
      })
    );
    expect(result).toEqual({
      success: false,
      messageId: null,
      error: 'smtp failed',
    });
  });

  test('sendSyncFailureEmail renders templates and delegates to sendEmail', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'sync-fail' });
    getSiteSettingsMock.mockResolvedValueOnce({
      email_alert_recipients: 'ops@test.com, admin@test.com',
    });

    const result = await emailService.sendSyncFailureEmail({
      report_key: 'astra_report',
      file_prefix: 'prefix',
      upload_timestamp: '2026-03-19T10:00:00.000Z',
      error_reason: 'Something failed',
      record_mismatch: { processed: 10, synced: 8, successFiles: 1, failedFiles: 1 },
      log_id: 7,
    });

    expect(renderFileMock).toHaveBeenCalled();
    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['ops@test.com', 'admin@test.com'],
        subject: expect.stringContaining('astra_report'),
        text: expect.stringContaining('Something failed'),
      })
    );
    expect(result).toEqual({ success: true, messageId: 'sync-fail' });
  });

  test('sendSyncFailureEmail returns false when recipients are missing', async () => {
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      email_alert_recipients: '',
    });

    const result = await emailService.sendSyncFailureEmail({ report_key: 'x' });

    expect(result).toEqual({ success: false });
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  test('sendSyncSuccessEmail returns false when recipients are missing', async () => {
    const { default: emailService } = await importModule();
    getSiteSettingsMock.mockResolvedValueOnce({
      mv_refresh_email_recipients: '',
    });

    const result = await emailService.sendSyncSuccessEmail({ report_key: 'x' });

    expect(result).toEqual({ success: false });
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  test('sendSyncSuccessEmail uses override recipients or site settings and delegates to sendEmail', async () => {
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'sync-ok' });

    await emailService.sendSyncSuccessEmail({
      report_title: 'campaign_report',
      upload_timestamp: '2026-03-19T10:00:00.000Z',
      to: 'override@test.com',
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['override@test.com'],
        subject: expect.stringContaining('campaign_report'),
      })
    );

    sendEmailSpy.mockClear();
    getSiteSettingsMock.mockResolvedValueOnce({
      mv_refresh_email_recipients: 'mv@test.com',
    });
    await emailService.sendSyncSuccessEmail({
      report_title: 'campaign_report',
      upload_timestamp: '2026-03-19T10:00:00.000Z',
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['mv@test.com'],
      })
    );
  });

  test('sendSyncSuccessEmail supports recipient array, omits date in subject when no timestamp', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'ok' });

    await emailService.sendSyncSuccessEmail({
      report_title: 'Daily MV',
      to: ['u1@test.com', 'u2@test.com'],
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['u1@test.com', 'u2@test.com'],
        subject: 'Daily MV has been refreshed successfully',
      })
    );
  });

  test('sendSyncFailureEmail uses override recipient array', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'fail-mail' });

    await emailService.sendSyncFailureEmail({
      to: ['p1@test.com', 'p2@test.com'],
      report_key: 'astra_report',
      upload_timestamp: '2026-03-19T10:00:00.000Z',
      error_reason: 'x',
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['p1@test.com', 'p2@test.com'],
      })
    );
  });

  test('sendSyncFailureEmail uses string override, unknown report key, invalid timestamp, text defaults', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'fail-min' });

    await emailService.sendSyncFailureEmail({
      to: 'solo@test.com',
      upload_timestamp: 'not-a-valid-date',
    });

    const failPayload = sendEmailSpy.mock.calls[0][0];
    expect(failPayload.to).toEqual(['solo@test.com']);
    expect(failPayload.subject).toContain('unknown');
    expect(failPayload.text).toContain('No error reason provided');
    expect(failPayload.text).toContain('Log ID          : —');
  });

  test('sendSyncFailureEmail record_mismatch uses fallbacks for missing counters', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'fail-mm' });

    await emailService.sendSyncFailureEmail({
      to: 'solo@test.com',
      report_key: 'r1',
      record_mismatch: {},
    });

    const { text } = sendEmailSpy.mock.calls[0][0];
    expect(text).toContain('Processed Records   : —');
    expect(text).toContain('Synced Records      : —');
  });

  test('formatEmailTimestamp handles Intl parts without dayPeriod', async () => {
    const partsSpy = jest
      .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
      .mockReturnValue([
        { type: 'day', value: '5' },
        { type: 'month', value: '3' },
        { type: 'year', value: '2026' },
        { type: 'hour', value: '10' },
        { type: 'minute', value: '00' },
        { type: 'second', value: '00' },
      ]);
    try {
      process.env.NODE_ENV = 'development';
      const { default: emailService } = await importModule();
      const sendEmailSpy = jest
        .spyOn(emailService, 'sendEmail')
        .mockResolvedValue({ success: true, messageId: 'ok-intl' });

      await emailService.sendSyncFailureEmail({
        to: 'a@test.com',
        report_key: 'r',
        upload_timestamp: '2026-03-05T10:00:00.000Z',
        error_reason: 'e',
      });

      const { text } = sendEmailSpy.mock.calls[0][0];
      expect(text).toMatch(/10:00:00\s*$/m);
    } finally {
      partsSpy.mockRestore();
    }
  });

  test('sendSyncSuccessEmail defaults report title and uses em dash when timestamp absent', async () => {
    process.env.NODE_ENV = 'development';
    const { default: emailService } = await importModule();
    const sendEmailSpy = jest
      .spyOn(emailService, 'sendEmail')
      .mockResolvedValue({ success: true, messageId: 'ok-def' });

    await emailService.sendSyncSuccessEmail({
      to: 'a@test.com',
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Report has been refreshed successfully',
        text: expect.stringContaining("The Report report's data has been successfully refreshed on —"),
      })
    );
  });

  test('EmailService constructor returns the same instance when called again', async () => {
    const { default: emailService } = await importModule();
    const again = new emailService.constructor();
    expect(again).toBe(emailService);
  });

  test('singleton export reuses same EmailService instance', async () => {
    const mod = await importModule();
    const mod2 = await import(MODULE_PATH);

    expect(mod.default).toBe(mod2.default);
  });
});
