import { jest } from '@jest/globals';

const MODULE_PATH = '../../../src/services/gbq-client.service.js';

describe('gbq-client.service', () => {
  let BigQueryMock;
  let loggerMock;
  const originalEnv = process.env.GBQ_SERVICE_ACCOUNT_JSON;

  const importModule = async () => {
    jest.resetModules();

    BigQueryMock = jest.fn(function BigQuery(options) {
      this.options = options;
    });
    loggerMock = { error: jest.fn() };

    jest.unstable_mockModule('@google-cloud/bigquery', () => ({
      BigQuery: BigQueryMock,
    }));
    jest.unstable_mockModule('../../../src/utils/logger.js', () => ({
      default: loggerMock,
    }));

    return import(MODULE_PATH);
  };

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.GBQ_SERVICE_ACCOUNT_JSON;
    } else {
      process.env.GBQ_SERVICE_ACCOUNT_JSON = originalEnv;
    }
  });

  test('creates a default BigQuery client when service account json is absent', async () => {
    delete process.env.GBQ_SERVICE_ACCOUNT_JSON;

    const mod = await importModule();
    const client = await mod.createBigQueryClient();

    expect(BigQueryMock).toHaveBeenCalledWith();
    expect(client).toBeInstanceOf(BigQueryMock);
    expect(mod.default).toBeInstanceOf(BigQueryMock);
  });

  test('creates a credentialed BigQuery client when service account json is present', async () => {
    process.env.GBQ_SERVICE_ACCOUNT_JSON = JSON.stringify({
      project_id: 'project-1',
      client_email: 'svc@test.com',
      private_key: 'private-key',
    });

    const { createBigQueryClient } = await importModule();
    const client = await createBigQueryClient();

    expect(BigQueryMock).toHaveBeenCalledWith({
      projectId: 'project-1',
      credentials: {
        client_email: 'svc@test.com',
        private_key: 'private-key',
      },
    });
    expect(client.options.projectId).toBe('project-1');
  });

  test('logs and rethrows when service account json is invalid or incomplete', async () => {
    delete process.env.GBQ_SERVICE_ACCOUNT_JSON;
    const { createBigQueryClient } = await importModule();
    process.env.GBQ_SERVICE_ACCOUNT_JSON = JSON.stringify({
      project_id: 'project-1',
      client_email: 'svc@test.com',
    });

    await expect(createBigQueryClient()).rejects.toThrow(
      'GBQ_SERVICE_ACCOUNT_JSON is missing required fields'
    );
    expect(loggerMock.error).toHaveBeenCalledWith('Failed to create BigQuery client', {
      error: 'GBQ_SERVICE_ACCOUNT_JSON is missing required fields',
    });
  });
});
