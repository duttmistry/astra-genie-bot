/**
 * Unit tests for site-settings site-setting.service.js (getSiteSettings)
 */
import { jest } from '@jest/globals';

const SERVICE_PATH = '../../../../src/modules/site-settings/services/site-setting.service.js';

describe('site-settings site-setting.service', () => {
  let findAllMock;

  const importService = async () => {
    jest.resetModules();
    findAllMock = jest.fn();

    jest.unstable_mockModule('../../../../src/models/index.js', () => ({
      default: {
        SiteSetting: { findAll: findAllMock },
      },
    }));

    return import(SERVICE_PATH);
  };

  test('getSiteSettings with keys.length > 0 calls findAll with where { key: keys }', async () => {
    const { getSiteSettings } = await importService();
    const data = [{ id: 1, key: 'a', value: '1' }];
    findAllMock.mockResolvedValue(data);

    const result = await getSiteSettings(['a', 'b']);

    expect(findAllMock).toHaveBeenCalledTimes(1);
    expect(findAllMock).toHaveBeenCalledWith({ where: { key: ['a', 'b'] } });
    expect(result).toEqual({ data });
  });

  test('getSiteSettings with empty keys array calls findAll with no where', async () => {
    const { getSiteSettings } = await importService();
    const data = [{ id: 1, key: 'x', value: 'y' }];
    findAllMock.mockResolvedValue(data);

    const result = await getSiteSettings([]);

    expect(findAllMock).toHaveBeenCalledTimes(1);
    expect(findAllMock).toHaveBeenCalledWith();
    expect(result).toEqual({ data });
  });

  test('getSiteSettings returns { error, data: [] } when findAll throws', async () => {
    const { getSiteSettings } = await importService();
    findAllMock.mockRejectedValue(new Error('DB error'));

    const result = await getSiteSettings(['a']);

    expect(result).toEqual({ error: 'DB error', data: [] });
  });
});
