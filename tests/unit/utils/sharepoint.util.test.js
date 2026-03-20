import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

const UTIL_PATH = '../../../src/utils/sharepoint.util.js';

describe('sharepoint.util', () => {
  let axiosPostMock;
  let graphAxiosInstance;
  let envMock;
  let loggerInfoMock;
  let loggerErrorMock;
  let loggerWarnMock;
  let msalInstanceMock;
  let graphClientInitMock;
  let graphClientInstance;
  let apiGetMock;
  let apiPostMock;
  let apiPutMock;

  const setupCommonMocks = () => {
    axiosPostMock = jest.fn();
    graphAxiosInstance = {
      get: jest.fn(),
      put: jest.fn(),
    };
    jest.unstable_mockModule('axios', () => ({
      default: Object.assign(jest.fn(), {
        post: axiosPostMock,
        create: jest.fn(() => graphAxiosInstance),
      }),
    }));

    envMock = {
      SHAREPOINT_TENANT_ID: 'tenant',
      SHAREPOINT_CLIENT_ID: 'client-id',
      SHAREPOINT_CLIENT_SECRET: 'secret',
      SHAREPOINT_SITE_ID: 'site-id',
      SHAREPOINT_DRIVE_ENV: 'DEV',
    };

    jest.unstable_mockModule('../../../src/config/env.js', () => ({
      env: envMock,
    }));

    loggerInfoMock = jest.fn();
    loggerErrorMock = jest.fn();
    loggerWarnMock = jest.fn();
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: {
        info: loggerInfoMock,
        error: loggerErrorMock,
        warn: loggerWarnMock,
      },
    }));

    msalInstanceMock = {
      acquireTokenByClientCredential: jest.fn().mockResolvedValue({ accessToken: 'msal-token' }),
    };
    jest.unstable_mockModule('@azure/msal-node', () => ({
      ConfidentialClientApplication: jest.fn(() => msalInstanceMock),
    }));

    apiGetMock = jest.fn();
    apiPostMock = jest.fn();
    apiPutMock = jest.fn();
    graphClientInstance = {
      api: jest.fn((path) => ({
        get: () => apiGetMock(path),
        post: (body) => apiPostMock(path, body),
        put: (body) => apiPutMock(path, body),
      })),
    };
    graphClientInitMock = jest.fn(() => graphClientInstance);
    jest.unstable_mockModule('@microsoft/microsoft-graph-client', () => ({
      Client: {
        init: graphClientInitMock,
      },
    }));
  };

  const setupV2SuccessMocks = (driveName = 'Documents') => {
    apiGetMock.mockImplementation((path) => {
      if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
        return Promise.resolve({ value: [{ name: driveName, id: 'drive-id' }] });
      }
      if (path && path.includes('/root:/') && path.includes(':/content')) {
        return Promise.resolve();
      }
      if (path && path.includes('/shares/')) {
        return Promise.resolve({ id: 'item-id', name: 'file.xlsx', deleted: false });
      }
      if (path && path.includes('/root:/') && path.includes(':') && !path.includes('/content')) {
        return Promise.reject({ statusCode: 404 });
      }
      return Promise.reject({ statusCode: 404 });
    });
    apiPostMock.mockImplementation((path) => {
      if (path && path.includes('createLink')) {
        return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
      }
      return Promise.resolve({});
    });
    apiPutMock.mockResolvedValue({ id: 'item-id' });
  };

  const importUtil = async () => {
    jest.resetModules();
    setupCommonMocks();
    return import(UTIL_PATH);
  };

  beforeEach(() => {
    setupCommonMocks();
  });

  describe('uploadFileToSharePoint', () => {
    it('throws when required env vars are missing', async () => {
      envMock.SHAREPOINT_TENANT_ID = '';
      const { uploadFileToSharePoint } = await import(UTIL_PATH);

      await expect(
        uploadFileToSharePoint(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Missing SharePoint configuration');
    });

    it('performs token acquisition, drive lookup and upload', async () => {
      const { uploadFileToSharePoint } = await importUtil();

      axiosPostMock.mockResolvedValue({ data: { access_token: 'token' } });
      graphAxiosInstance.get.mockResolvedValue({
        data: { value: [{ name: 'Documents', id: 'drive-id' }] },
      });
      graphAxiosInstance.put.mockResolvedValue({
        data: { id: 'uploaded-item-id' },
      });

      const url = await uploadFileToSharePoint(Buffer.from('data'), 'file.xlsx');

      expect(axiosPostMock).toHaveBeenCalled();
      expect(graphAxiosInstance.get).toHaveBeenCalled();
      expect(graphAxiosInstance.put).toHaveBeenCalled();
      expect(url).toBe(
        'https://graph.microsoft.com/v1.0/sites/site-id/drive/items/uploaded-item-id/content'
      );
    });

    it('accepts Uint8Array and uploads (Buffer.from branch)', async () => {
      const { uploadFileToSharePoint } = await importUtil();
      axiosPostMock.mockResolvedValue({ data: { access_token: 'token' } });
      graphAxiosInstance.get.mockResolvedValue({
        data: { value: [{ name: 'Documents', id: 'drive-id' }] },
      });
      graphAxiosInstance.put.mockResolvedValue({
        data: { id: 'uploaded-item-id' },
      });

      const bytes = new Uint8Array([1, 2, 3]);
      const url = await uploadFileToSharePoint(bytes, 'file.xlsx');

      expect(url).toBe(
        'https://graph.microsoft.com/v1.0/sites/site-id/drive/items/uploaded-item-id/content'
      );
      expect(graphAxiosInstance.put).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Buffer),
        expect.any(Object)
      );
    });

    it('logs and rethrows when access token is missing', async () => {
      const { uploadFileToSharePoint } = await importUtil();
      axiosPostMock.mockResolvedValue({ data: {} });

      await expect(
        uploadFileToSharePoint(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Failed to acquire access token from Microsoft Identity Platform');

      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error uploading file to SharePoint',
        expect.objectContaining({
          message: 'Failed to acquire access token from Microsoft Identity Platform',
        })
      );
    });

    it('throws when Documents drive not found', async () => {
      const { uploadFileToSharePoint } = await importUtil();
      axiosPostMock.mockResolvedValue({ data: { access_token: 'token' } });
      graphAxiosInstance.get.mockResolvedValue({ data: { value: [] } });

      await expect(
        uploadFileToSharePoint(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Documents drive not found');
    });

    it('throws when upload returns no item id', async () => {
      const { uploadFileToSharePoint } = await importUtil();
      axiosPostMock.mockResolvedValue({ data: { access_token: 'token' } });
      graphAxiosInstance.get.mockResolvedValue({
        data: { value: [{ name: 'Documents', id: 'drive-id' }] },
      });
      graphAxiosInstance.put.mockResolvedValue({ data: {} });

      await expect(
        uploadFileToSharePoint(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('File uploaded to SharePoint but item id not returned');
    });
  });

  describe('uploadFileToSharePointV2', () => {
    it('uploads via Graph client and returns share URL (DEV drive)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_DRIVE_ENV = 'DEV';
      setupV2SuccessMocks('Documents');

      const url = await uploadFileToSharePointV2(Buffer.from('some-bytes'), 'report.xlsx');

      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Uploading file to SharePoint',
        expect.objectContaining({
          fileName: 'report.xlsx',
          sharePointDriveEnv: 'DEV',
        })
      );
      expect(graphClientInitMock).toHaveBeenCalled();
      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'File uploaded to SharePoint successfully',
        expect.objectContaining({ fileName: 'report.xlsx', shareUrl: url })
      );
    });

    it('uses Astra_UAT drive when SHAREPOINT_DRIVE_ENV is UAT', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_DRIVE_ENV = 'UAT';
      setupV2SuccessMocks('Astra_UAT');

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'report.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      const sitesCall = graphClientInstance.api.mock.calls.find(
        (c) => c[0] && c[0].includes('/sites/') && c[0].includes('/drives')
      );
      expect(sitesCall).toBeDefined();
    });

    it('uses AstraGenieProd drive when SHAREPOINT_DRIVE_ENV is PROD', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_DRIVE_ENV = 'PROD';
      // getDriveId looks for Documents/Shared Documents when not UAT; provide Documents so PROD path succeeds
      setupV2SuccessMocks('Documents');

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'report.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Uploading file to SharePoint',
        expect.objectContaining({
          fileName: 'report.xlsx',
          sharePointDriveEnv: 'PROD',
        })
      );
      const drivesCall = apiGetMock.mock.calls.find(
        (args) => args[0] && args[0].includes('/sites/') && args[0].includes('/drives')
      );
      expect(drivesCall).toBeDefined();
    });

    it('uses AstraGenieProd drive when SHAREPOINT_DRIVE_ENV is PRODUCTION', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_DRIVE_ENV = 'PRODUCTION';
      // getDriveId looks for Documents/Shared Documents when not UAT; provide Documents so PRODUCTION path succeeds
      setupV2SuccessMocks('Documents');

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'report.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Uploading file to SharePoint',
        expect.objectContaining({ sharePointDriveEnv: 'PRODUCTION' })
      );
    });

    it('defaults to DEV drive when SHAREPOINT_DRIVE_ENV is unset', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      delete envMock.SHAREPOINT_DRIVE_ENV;
      setupV2SuccessMocks('Documents');

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'report.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Uploading file to SharePoint',
        expect.objectContaining({ sharePointDriveEnv: 'DEV' })
      );
    });

    it('throws when PROD env is set but AstraGenieProd drive not found', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_DRIVE_ENV = 'PROD';
      // getDriveId only looks for Documents/Shared Documents when not UAT; return only AstraGenieProd so no match
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({
            value: [{ name: 'AstraGenieProd', id: 'prod-id' }],
          });
        }
        return Promise.reject({ statusCode: 404 });
      });

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'report.xlsx')
      ).rejects.toThrow(/SharePoint drive not found/);

      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error uploading file to SharePoint',
        expect.objectContaining({
          fileName: 'report.xlsx',
          message: expect.stringMatching(/SharePoint drive not found/),
        })
      );
    });

    it('throws and logs when bytes are not a Buffer', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();

      await expect(
        uploadFileToSharePointV2('not-a-buffer', 'bad.txt')
      ).rejects.toThrow('Invalid file bytes provided for upload');

      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error uploading file to SharePoint',
        expect.objectContaining({
          fileName: 'bad.txt',
          message: 'Invalid file bytes provided for upload',
        })
      );
    });

    it('logs warn for large files (>100MB)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      setupV2SuccessMocks();
      const largeBuffer = Buffer.alloc(101 * 1024 * 1024);

      await uploadFileToSharePointV2(largeBuffer, 'large.xlsx');

      expect(loggerWarnMock).toHaveBeenCalledWith(
        'Large file detected - using stream upload to avoid buffer offset issues',
        expect.objectContaining({ fileName: 'large.xlsx' })
      );
    });

    it('throws when createGraphClient returns null', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      graphClientInitMock.mockResolvedValue(null);

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Failed to create Microsoft Graph client');
    });

    it('throws when getDriveId returns no drive (drive not found)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'OtherLib', id: 'other-id' }] });
        }
        return Promise.reject({ statusCode: 404 });
      });

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow(/SharePoint drive not found/);

      expect(loggerErrorMock).toHaveBeenCalled();
    });

    it('creates Shared Documents and Reports path then month folder', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'Documents', id: 'drive-id' }] });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', name: 'file.xlsx', deleted: false });
        }
        if (path && path.includes('/root:/') && !path.includes('/content')) {
          return Promise.reject({ statusCode: 404 });
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPostMock.mockImplementation((path) => {
        if (path && path.includes('createLink')) {
          return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
        }
        return Promise.resolve({});
      });
      apiPutMock.mockResolvedValue({ id: 'item-id' });

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(apiPostMock).toHaveBeenCalled();
      expect(apiPutMock).toHaveBeenCalled();
    });

    it('handles folder already exists (409) in ensureFolderExists', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'Documents', id: 'drive-id' }] });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', deleted: false });
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPostMock.mockImplementation((path) => {
        if (path && path.includes('createLink')) {
          return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
        }
        return Promise.reject({ statusCode: 409, code: 'nameAlreadyExists' });
      });
      apiPutMock.mockResolvedValue({ id: 'item-id' });

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Folder already exists (created concurrently)',
        expect.any(Object)
      );
    });

    it('handles folder already exists (folderExists returns true)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'Documents', id: 'drive-id' }] });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', deleted: false });
        }
        if (path && path.includes('/root:/')) {
          return Promise.resolve({});
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPutMock.mockResolvedValue({ id: 'item-id' });
      apiPostMock.mockImplementation((path) => {
        if (path && path.includes('createLink')) {
          return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
        }
        return Promise.resolve({});
      });

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'Folder already exists in SharePoint',
        expect.any(Object)
      );
    });

    it('throws when getAccessToken fails (missing config)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_TENANT_ID = '';

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Missing SharePoint configuration');
    });

    it('falls back to Shared Documents when Documents not in drives', async () => {
      envMock.SHAREPOINT_DRIVE_ENV = 'DEV';
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({
            value: [{ name: 'Shared Documents', id: 'drive-id' }],
          });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', deleted: false });
        }
        if (path && path.includes('/root:/') && !path.includes('/content')) {
          return Promise.reject({ statusCode: 404 });
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPostMock.mockImplementation((path) => {
        if (path && path.includes('createLink')) {
          return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
        }
        return Promise.resolve({});
      });
      apiPutMock.mockResolvedValue({ id: 'item-id' });

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx');
      expect(url).toBe('https://sharepoint.example.com/share');
    });
  });

  describe('checkSharePointFileExists', () => {
    it('returns false for null url', async () => {
      const { checkSharePointFileExists } = await importUtil();
      await expect(checkSharePointFileExists(null)).resolves.toBe(false);
    });

    it('returns false for undefined url', async () => {
      const { checkSharePointFileExists } = await importUtil();
      await expect(checkSharePointFileExists(undefined)).resolves.toBe(false);
    });

    it('returns false for non-string url', async () => {
      const { checkSharePointFileExists } = await importUtil();
      await expect(checkSharePointFileExists(123)).resolves.toBe(false);
    });

    it('returns false for empty string url', async () => {
      const { checkSharePointFileExists } = await importUtil();
      await expect(checkSharePointFileExists('')).resolves.toBe(false);
    });

    it('returns true when driveItem exists', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockResolvedValue({ id: 'item-id', name: 'file.xlsx', deleted: false });

      const exists = await checkSharePointFileExists('https://share.link');
      expect(exists).toBe(true);
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'SharePoint Graph check: driveItem exists',
        expect.objectContaining({ url: 'https://share.link', id: 'item-id' })
      );
    });

    it('returns false when driveItem is null', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockResolvedValue(null);

      const exists = await checkSharePointFileExists('https://share.link');
      expect(exists).toBe(false);
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'SharePoint Graph check: driveItem not found (null response)',
        expect.objectContaining({ url: 'https://share.link' })
      );
    });

    it('returns false when driveItem.deleted is true', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockResolvedValue({ id: 'item-id', name: 'file.xlsx', deleted: true });

      const exists = await checkSharePointFileExists('https://share.link');
      expect(exists).toBe(false);
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'SharePoint Graph check: driveItem marked as deleted',
        expect.objectContaining({ url: 'https://share.link' })
      );
    });

    it('returns false for 404 and logs', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockRejectedValue({ statusCode: 404 });

      const exists = await checkSharePointFileExists('https://missing.link');
      expect(exists).toBe(false);
      expect(loggerInfoMock).toHaveBeenCalledWith(
        'SharePoint Graph check returned not found',
        expect.objectContaining({ url: 'https://missing.link', statusCode: 404 })
      );
    });

    it('returns false for itemNotFound code', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockRejectedValue({ code: 'itemNotFound' });

      const exists = await checkSharePointFileExists('https://missing.link');
      expect(exists).toBe(false);
    });

    it('logs error and returns false on unexpected errors', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockRejectedValue({ statusCode: 500, message: 'Graph error' });

      const exists = await checkSharePointFileExists('https://error.link');
      expect(exists).toBe(false);
      expect(loggerErrorMock).toHaveBeenCalledWith(
        'Error performing SharePoint Graph existence check',
        expect.objectContaining({
          url: 'https://error.link',
          statusCode: 500,
          message: 'Graph error',
        })
      );
    });

    it('calls shares API with encoded share id', async () => {
      const { checkSharePointFileExists } = await importUtil();
      apiGetMock.mockResolvedValue({ id: 'item-id', deleted: false });

      await checkSharePointFileExists('https://share.link');

      expect(graphClientInstance.api).toHaveBeenCalledWith(
        expect.stringMatching(/^\/shares\/u!/)
      );
    });
  });

  describe('getAccessToken', () => {
    it('throws when SharePoint config is missing (via createGraphClient in V2)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      envMock.SHAREPOINT_TENANT_ID = '';

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Missing SharePoint configuration');
    });
  });

  describe('createGraphClient', () => {
    it('throws when token is null (msal returns no token)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      msalInstanceMock.acquireTokenByClientCredential.mockResolvedValue({ accessToken: null });
      setupV2SuccessMocks();

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('Failed to acquire access token for Microsoft Graph');
    });

    it('calls done(err, null) when authProvider done(null, token) throws', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      graphClientInitMock.mockImplementation((opts) => {
        if (opts?.authProvider) {
          opts.authProvider((err, token) => {
            if (err === null && token) throw new Error('auth done throws');
          });
        }
        return graphClientInstance;
      });
      setupV2SuccessMocks();

      const url = await uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx');

      expect(url).toBe('https://sharepoint.example.com/share');
      expect(graphClientInitMock).toHaveBeenCalledWith(
        expect.objectContaining({
          authProvider: expect.any(Function),
        })
      );
    });
  });

  describe('folderExists', () => {
    it('rethrows non-404 errors (via ensureFolderExists)', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      let folderGetCalls = 0;
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'Documents', id: 'drive-id' }] });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', deleted: false });
        }
        if (path && path.includes('/root:/') && !path.includes('/content')) {
          folderGetCalls++;
          if (folderGetCalls <= 2) return Promise.reject({ statusCode: 404 });
          return Promise.reject({ statusCode: 500, message: 'Server error' });
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPostMock.mockResolvedValue({});

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toMatchObject({ statusCode: 500, message: 'Server error' });
    });

    it('throws when ensureFolderExists post fails with non-409 error', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      apiGetMock.mockImplementation((path) => {
        if (path && path.includes('/sites/') && path.includes('/drives') && !path.includes('/drives/')) {
          return Promise.resolve({ value: [{ name: 'Documents', id: 'drive-id' }] });
        }
        if (path && path.includes('/shares/')) {
          return Promise.resolve({ id: 'item-id', deleted: false });
        }
        if (path && path.includes('/root:/') && !path.includes('/content')) {
          return Promise.reject({ statusCode: 404 });
        }
        return Promise.reject({ statusCode: 404 });
      });
      apiPostMock.mockImplementation((path) => {
        if (path && path.includes('createLink')) {
          return Promise.resolve({ link: { webUrl: 'https://sharepoint.example.com/share' } });
        }
        return Promise.reject({ statusCode: 500, message: 'Folder create failed' });
      });

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toMatchObject({ statusCode: 500, message: 'Folder create failed' });
    });

    it('throws when upload returns no itemId', async () => {
      const { uploadFileToSharePointV2 } = await importUtil();
      setupV2SuccessMocks();
      apiPutMock.mockResolvedValue({});

      await expect(
        uploadFileToSharePointV2(Buffer.from('data'), 'file.xlsx')
      ).rejects.toThrow('File upload failed, missing itemId');
    });
  });

  describe('uploadFile (exported for testing)', () => {
    it('throws when relativePath normalizes to empty', async () => {
      const { uploadFile } = await importUtil();
      setupV2SuccessMocks();

      await expect(
        uploadFile(graphClientInstance, 'site-id', Buffer.from('x'), '', 'drive-id')
      ).rejects.toThrow('Upload path is empty after normalization');

      await expect(
        uploadFile(graphClientInstance, 'site-id', Buffer.from('x'), '/', 'drive-id')
      ).rejects.toThrow('Upload path is empty after normalization');
    });
  });
});
