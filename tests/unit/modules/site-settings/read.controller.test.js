/**
 * Unit tests for site-settings read.controller.js
 */
import { jest } from '@jest/globals';

const CONTROLLER_PATH = '../../../../src/modules/site-settings/controllers/read.controller.js';

describe('site-settings read.controller', () => {
  let getSiteSettingsMock;
  let successResponseMock;
  let errorResponseMock;

  const importController = async () => {
    jest.resetModules();
    getSiteSettingsMock = jest.fn();
    successResponseMock = jest.fn((res, data, status) => ({ res, data, status }));
    errorResponseMock = jest.fn((res, msg, status) => ({ res, msg, status }));

    jest.unstable_mockModule('../../../../src/utils/response.js', () => ({
      successResponse: successResponseMock,
      errorResponse: errorResponseMock,
    }));
    jest.unstable_mockModule('../../../../src/modules/site-settings/services/site-setting.service.js', () => ({
      getSiteSettings: getSiteSettingsMock,
    }));

    return import(CONTROLLER_PATH);
  };

  test('getSiteSettingsList returns siteSettings when keys header present', async () => {
    const { getSiteSettingsList } = await importController();
    getSiteSettingsMock.mockResolvedValue({ data: [{ key: 'a', value: '1' }] });

    const req = { headers: { keys: 'a,b' }, requestId: 'r1' };
    const res = {};

    await getSiteSettingsList(req, res);

    expect(getSiteSettingsMock).toHaveBeenCalledWith(['a', 'b']);
    expect(successResponseMock).toHaveBeenCalledWith(res, { data: [{ key: 'a', value: '1' }] }, 200, 'r1', req);
  });

  test('getSiteSettingsList calls getSiteSettings with empty array when no keys header', async () => {
    const { getSiteSettingsList } = await importController();
    getSiteSettingsMock.mockResolvedValue({ data: [] });

    const req = { headers: {}, requestId: 'r2' };
    const res = {};

    await getSiteSettingsList(req, res);

    expect(getSiteSettingsMock).toHaveBeenCalledWith([]);
    expect(successResponseMock).toHaveBeenCalledWith(res, { data: [] }, 200, 'r2', req);
  });

  test('getSiteSettingsList returns errorResponse when getSiteSettings throws', async () => {
    const { getSiteSettingsList } = await importController();
    getSiteSettingsMock.mockRejectedValue(new Error('DB error'));

    const req = { headers: {}, requestId: 'r3' };
    const res = {};

    await getSiteSettingsList(req, res);

    expect(errorResponseMock).toHaveBeenCalledWith(res, 'DB error', 500, 'INTERNAL_ERROR', 'r3', req);
  });
});
