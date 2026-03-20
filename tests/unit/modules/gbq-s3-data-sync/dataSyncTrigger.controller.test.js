import { jest } from '@jest/globals';

const MODULE_PATH =
  '../../../../src/modules/gbq-s3-data-sync/controllers/dataSyncTrigger.controller.js';

describe('dataSyncTrigger.controller', () => {
  let triggerSyncJobMock;
  let sendEmailMock;
  let cronCoreLogicMock;
  let loggerMock;

  const importModule = async () => {
    jest.resetModules();
    triggerSyncJobMock = jest.fn();
    sendEmailMock = jest.fn();
    cronCoreLogicMock = jest.fn();
    loggerMock = { info: jest.fn(), error: jest.fn() };

    jest.unstable_mockModule(
      '../../../../src/modules/gbq-s3-data-sync/services/dataSyncTrigger.service.js',
      () => ({
        triggerSyncJob: triggerSyncJobMock,
      })
    );
    jest.unstable_mockModule('../../../../src/services/email.service.js', () => ({
      default: { sendEmail: sendEmailMock },
    }));
    jest.unstable_mockModule(
      '../../../../src/modules/gbq-s3-data-sync/crons/uploadDeltaDataGbq.crons.js',
      () => ({
        cronCoreLogic: cronCoreLogicMock,
      })
    );
    jest.unstable_mockModule('../../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));

    return import(MODULE_PATH);
  };

  const makeRes = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  test('triggerDeltaSync returns success and handles synchronous failure', async () => {
    let mod = await importModule();
    let res = makeRes();

    await mod.triggerDeltaSync({}, res);
    expect(triggerSyncJobMock).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);

    mod = await importModule();
    res = makeRes();
    triggerSyncJobMock.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await mod.triggerDeltaSync({}, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test('sendTestEmail returns 200 on success, 500 on false result, and 500 on thrown error', async () => {
    let mod = await importModule();
    let res = makeRes();
    sendEmailMock.mockResolvedValueOnce({ success: true, messageId: 'm1' });

    await mod.sendTestEmail({}, res);
    expect(loggerMock.info).toHaveBeenCalledWith('[test-email] Test email sent successfully', {
      messageId: 'm1',
    });
    expect(res.status).toHaveBeenCalledWith(200);

    mod = await importModule();
    res = makeRes();
    sendEmailMock.mockResolvedValueOnce({ success: false });
    await mod.sendTestEmail({}, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
      })
    );

    mod = await importModule();
    res = makeRes();
    sendEmailMock.mockRejectedValueOnce(new Error('smtp down'));
    await mod.sendTestEmail({}, res);
    expect(loggerMock.error).toHaveBeenCalledWith(
      '[test-email] Failed to send test email',
      expect.objectContaining({ error: 'smtp down' })
    );
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test('generateHashKey returns success and handles synchronous failure', async () => {
    let mod = await importModule();
    let res = makeRes();

    await mod.generateHashKey({}, res);
    expect(cronCoreLogicMock).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);

    mod = await importModule();
    res = makeRes();
    cronCoreLogicMock.mockImplementationOnce(() => {
      throw new Error('hash failed');
    });
    await mod.generateHashKey({}, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
