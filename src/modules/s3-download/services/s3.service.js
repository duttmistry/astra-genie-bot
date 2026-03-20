/**
 * S3 service
 * Connects to AWS S3 and provides file download
 */
import { S3Client, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';

let s3Client = null;

/**
 * Get or create S3 client (lazy init)
 * @returns {S3Client|null}
 */
export const getS3Client = () => {
  if (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY || !env.AWS_S3_BUCKET) {
    logger.warn(
      'S3 not configured: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_S3_BUCKET are required'
    );
    return null;
  }
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
};

/**
 * Check if S3 is configured and available
 * @returns {boolean}
 */
export const isS3Configured = () => {
  return !!(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_S3_BUCKET);
};

/**
 * Get object from S3 (returns stream and metadata)
 * @param {string} key - S3 object key (path within bucket)
 * @returns {Promise<{ Body: ReadableStream, ContentType?: string, ContentLength?: number, ContentDisposition?: string }>}
 */
export const getObject = async (key) => {
  const client = getS3Client();
  if (!client) {
    const error = new Error('S3 is not configured');
    error.code = 'S3_NOT_CONFIGURED';
    throw error;
  }
  const command = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
  });
  const response = await client.send(command);
  return {
    Body: response.Body,
    ContentType: response.ContentType,
    ContentLength: response.ContentLength,
    ContentDisposition: response.ContentDisposition,
    Metadata: response.Metadata,
  };
};

/**
 * List object keys in the bucket (optionally under a prefix/folder)
 * @param {Object} options
 * @param {string} [options.prefix] - Folder path prefix (e.g. 'reports/2024')
 * @param {number} [options.maxKeys=100] - Max keys to return
 * @param {string} [options.continuationToken] - Pagination token for ListObjectsV2
 * @returns {Promise<{ keys: string[], truncated: boolean, nextContinuationToken?: string }>}
 */
export const listObjectKeys = async ({ prefix = '', maxKeys = 100, continuationToken } = {}) => {
  const client = getS3Client();
  if (!client) {
    const error = new Error('S3 is not configured');
    error.code = 'S3_NOT_CONFIGURED';
    throw error;
  }
  const command = new ListObjectsV2Command({
    Bucket: env.AWS_S3_BUCKET,
    Prefix: prefix || undefined,
    MaxKeys: Math.min(Math.max(1, maxKeys), 1000),
    ContinuationToken: continuationToken || undefined,
  });
  const response = await client.send(command);
  const keys = (response.Contents || []).map((item) => item.Key).filter(Boolean);
  return {
    keys,
    truncated: response.IsTruncated === true,
    nextContinuationToken: response.NextContinuationToken || undefined,
  };
};

/**
 * List all object keys under a prefix (paginates until no more keys)
 * @param {Object} options
 * @param {string} [options.prefix] - Folder path prefix (e.g. 'ASTRA_GENIE_CALL_DETAIL')
 * @returns {Promise<string[]>}
 */
export const listAllObjectKeysWithPrefix = async ({ prefix = '' } = {}) => {
  const allKeys = [];
  let nextToken;
  do {
    const result = await listObjectKeys({
      prefix,
      maxKeys: 1000,
      continuationToken: nextToken,
    });
    allKeys.push(...result.keys);
    nextToken = result.truncated ? result.nextContinuationToken : undefined;
  } while (nextToken);
  return allKeys;
};
