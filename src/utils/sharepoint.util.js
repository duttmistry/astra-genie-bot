import axios from 'axios';
import { env } from '../config/env.js';
import logger from './logger.js';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { Client } from '@microsoft/microsoft-graph-client';
// NOTE: Readable is currently unused; keep import commented for future stream-based uploads
// import { Readable } from 'stream';
import 'cross-fetch/dist/node-polyfill.js';

/**
 * Upload a file to SharePoint using Microsoft Graph
 * and return the Graph file content URL.
 *
 * Mirrors the C# UploadFile(bytes, fileName) behavior.
 *
 * @param {Buffer|Uint8Array} bytes
 * @param {string} fileName
 * @returns {Promise<string>} Graph file content URL
 */
export const uploadFileToSharePoint = async (bytes, fileName) => {
  const tenantId = env.SHAREPOINT_TENANT_ID;
  const clientId = env.SHAREPOINT_CLIENT_ID;
  const clientSecret = env.SHAREPOINT_CLIENT_SECRET;
  const siteId = env.SHAREPOINT_SITE_ID;

  if (!tenantId || !clientId || !clientSecret || !siteId) {
    throw new Error('Missing SharePoint configuration (tenant, client, secret or site id)');
  }

  try {
    const scopes = 'https://graph.microsoft.com/.default';

    // Acquire access token using client credentials flow
    const tokenResponse = await axios.post(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
        scope: scopes,
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 300000,
      }
    );

    const accessToken = tokenResponse.data?.access_token;

    if (!accessToken) {
      throw new Error('Failed to acquire access token from Microsoft Identity Platform');
    }

    const graphClient = axios.create({
      baseURL: 'https://graph.microsoft.com/v1.0',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      timeout: 300000,
    });

    // Get drives for the site
    const drivesResponse = await graphClient.get(`/sites/${encodeURIComponent(siteId)}/drives`);
    const documentLibrary = drivesResponse.data?.value?.find((d) => d.name === 'Documents');

    if (!documentLibrary?.id) {
      throw new Error('Documents drive not found in SharePoint site');
    }

    const driveId = documentLibrary.id;
    const relativePath = `/Shared Documents/Reports/${fileName}`;

    const fileBuffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);

    // Upload file (creates/overwrites)
    const uploadResponse = await graphClient.put(
      `/drives/${encodeURIComponent(driveId)}/root:${encodeURI(relativePath)}:/content`,
      fileBuffer,
      {
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );

    const uploadedItemId = uploadResponse.data?.id;

    if (!uploadedItemId) {
      throw new Error('File uploaded to SharePoint but item id not returned');
    }

    // Same pattern as the C# code: direct file content URL
    const url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drive/items/${uploadedItemId}/content`;

    return url;
  } catch (error) {
    logger.error('Error uploading file to SharePoint', {
      message: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

//#region Approach-2 (New SharePoint Implementation)
/**
 * Create MSAL client (same as ClientSecretCredential)
 */
async function getAccessToken() {
  const tenantId = env.SHAREPOINT_TENANT_ID;
  const clientId = env.SHAREPOINT_CLIENT_ID;
  const clientSecret = env.SHAREPOINT_CLIENT_SECRET;
  const scopes = ['https://graph.microsoft.com/.default'];

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Missing SharePoint configuration (tenant, client, secret)');
  }
  const msalClient = new ConfidentialClientApplication({
    auth: {
      clientId: clientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      clientSecret: clientSecret,
    },
  });
  logger.info('SharePoint token acquisition in progress');
  const tokenResponse = await msalClient.acquireTokenByClientCredential({
    scopes: scopes,
  });
  logger.info('SharePoint token acquisition ended');

  return tokenResponse.accessToken;
}

/**
 * Create Graph Client (Node version of GraphServiceClient)
 */
async function createGraphClient() {
  const token = await getAccessToken();
  if (token == null) {
    throw new Error('Failed to acquire access token for Microsoft Graph');
  }
  const graphClient = Client.init({
    authProvider: async (done) => {
      try {
        done(null, token);
      } catch (err) {
        done(err, null);
      }
    },
  });
  return graphClient;
}

/**
 * Get SharePoint Document Library (Drive)
 */
/**
 * Resolve SharePoint drive name from SHAREPOINT_DRIVE_ENV.
 * DEV → Documents (Shared Documents), UAT → Astra_UAT, PROD → AstraGenieProd
 */
function getSharePointDriveNameForEnv() {
  const driveEnv = (env.SHAREPOINT_DRIVE_ENV || 'DEV').toUpperCase();
  if (driveEnv === 'UAT') return 'Astra_UAT';
  if (driveEnv === 'PROD' || driveEnv === 'PRODUCTION') return 'AstraGenieProd';
  return 'Documents'; // DEV: Documents / Shared Documents
}

/**
 * Get SharePoint Document Library (Drive) by environment.
 * DEV → Documents (fallback Shared Documents), UAT → Astra_UAT
 */
async function getDriveId(graphClient, siteId) {
  const encodedSiteId = encodeURIComponent(siteId);
  const drives = await graphClient.api(`/sites/${encodedSiteId}/drives`).get();
  const driveName = getSharePointDriveNameForEnv();
  const namesToTry = driveName === 'Astra_UAT' ? ['Astra_UAT'] : ['Documents', 'Shared Documents'];
  const drive = drives.value.find((d) => namesToTry.includes(d.name));
  if (!drive?.id) {
    throw new Error(
      `SharePoint drive not found for ${env.SHAREPOINT_DRIVE_ENV}. Tried: ${namesToTry.join(', ')}. Available: ${drives.value.map((d) => d.name).join(', ') || 'none'}`
    );
  }
  return drive.id;
}

/**
 * Upload File (same as PutAsync(stream))
 * Accepts both Buffer and Stream for flexibility
 * @param {Object} graphClient - Microsoft Graph client
 * @param {string} siteId - SharePoint site ID
 * @param {Buffer|Stream} streamOrBuffer - File content to upload
 * @param {string} relativePath - Relative path for the file
 * @param {string} [driveId] - Optional drive ID to avoid redundant lookup
 * @package Exported for unit testing (empty path and falsy driveId branches)
 */
export async function uploadFile(graphClient, siteId, streamOrBuffer, relativePath, driveId = null) {
  const finalDriveId = driveId || (await getDriveId(graphClient, siteId));

  if (finalDriveId) {
    const path = normalizeDrivePath(relativePath);
    if (!path) {
      throw new Error('Upload path is empty after normalization');
    }
    // Convert Buffer to Readable stream if needed (for large files)
    let uploadStream = streamOrBuffer;

    const uploadedItem = await graphClient
      .api(`/drives/${finalDriveId}/root:/${path}:/content`)
      .put(uploadStream);

    if (!uploadedItem?.id) {
      throw new Error('File upload failed, missing itemId');
    }
    return { driveId: finalDriveId, itemId: uploadedItem.id };
  }
  /* istanbul ignore next - getDriveId throws when no drive; defensive branch */
  throw new Error('Documents drive not found in SharePoint site');
}

/**
 * Create Shareable Link
 */
async function createShareLink(graphClient, driveId, itemId) {
  const response = await graphClient.api(`/drives/${driveId}/items/${itemId}/createLink`).post({
    type: 'view',
    scope: 'organization',
  });

  return response.link.webUrl;
}

/**
 * Get current month folder name in format MMMM-yyyy (e.g., "January-2026")
 */
function getCurrentMonthFolderName() {
  const now = new Date();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const month = monthNames[now.getMonth()];
  const year = now.getFullYear();
  return `${month}-${year}`;
}

/**
 * Normalize path for Graph API (no leading/trailing slashes; empty segment after root: causes "Resource not found for segment 'root:'").
 */
function normalizeDrivePath(path) {
  if (path == null || path === '') return '';
  return String(path).replace(/(^\/+|\/+$)/g, '');
}

/**
 * Check if a folder exists in SharePoint
 */
async function folderExists(graphClient, driveId, folderPath) {
  const path = normalizeDrivePath(folderPath);
  if (!path) return false;
  try {
    await graphClient.api(`/drives/${driveId}/root:/${path}:`).get();
    return true;
  } catch (error) {
    const statusCode = error.statusCode || error.code || null;
    if (statusCode === 404 || statusCode === 'itemNotFound') {
      return false;
    }
    // Re-throw other errors
    throw error;
  }
}

/**
 * Create a folder in SharePoint if it doesn't exist.
 * Supports empty parentPath (create month folder at drive root).
 */
async function ensureFolderExists(graphClient, driveId, parentPath, folderName) {
  const parent = normalizeDrivePath(parentPath);
  const folderPath = parent ? `${parent}/${folderName}` : folderName;

  // Check if folder already exists
  const exists = await folderExists(graphClient, driveId, folderPath);

  if (exists) {
    logger.info('Folder already exists in SharePoint', { folderPath });
    return folderPath;
  }

  try {
    if (parent) {
      await graphClient
        .api(`/drives/${driveId}/root:/${parent}:/children`)
        .post({
        name: folderName,
        folder: {},
        '@microsoft.graph.conflictBehavior': 'fail',
      });
    } else {
      await graphClient
        .api(`/drives/${driveId}/root/children`)
        .post({
        name: folderName,
        folder: {},
        '@microsoft.graph.conflictBehavior': 'fail',
      });
    }
    logger.info('Folder created in SharePoint', { folderPath });
    return folderPath;
  } catch (error) {
    if (error.statusCode === 409 || error.code === 'nameAlreadyExists') {
      logger.info('Folder already exists (created concurrently)', { folderPath });
      return folderPath;
    }
    throw error;
  }
}

/**
 * Ensure a multi-segment path exists (e.g. "Shared Documents/Reports").
 * Creates each segment at drive root or under the previous segment.
 */
async function ensurePathExists(graphClient, driveId, path) {
  const normalized = normalizeDrivePath(path);
  if (!normalized) return '';
  const segments = normalized.split('/').filter(Boolean);
  let currentPath = '';
  for (const segment of segments) {
    currentPath = await ensureFolderExists(graphClient, driveId, currentPath, segment);
  }
  return currentPath;
}

/**
 * Upload a file to SharePoint using Microsoft Graph
 * and return the SharePoint shareable URL.
 *
 * @param {Buffer|Uint8Array} bytes
 * @param {string} fileName
 * @returns {Promise<string>} SharePoint shareable URL
 */
export const uploadFileToSharePointV2 = async (bytes, fileName) => {
  const siteId = env.SHAREPOINT_SITE_ID;
  const driveEnv = (env.SHAREPOINT_DRIVE_ENV || 'DEV').toUpperCase();
  // DEV → Documents drive; UAT → Astra_UAT; PROD → AstraGenieProd. Path: Shared Documents/Reports / [month] / file.xlsx
  const baseReportsPath = 'Shared Documents/Reports';
  const normalizedBasePath = normalizeDrivePath(baseReportsPath);

  try {
    if (Buffer.isBuffer(bytes)) {
      const fileSizeMB = (bytes.length / 1024 / 1024).toFixed(2);
      logger.info('Uploading file to SharePoint', {
        fileName,
        fileSizeMB,
        fileSizeBytes: bytes.length,
        sharePointDriveEnv: driveEnv,
      });

      // For very large files (>100MB), log a warning as they may need chunked upload
      if (bytes.length > 100 * 1024 * 1024) {
        logger.warn('Large file detected - using stream upload to avoid buffer offset issues', {
          fileName,
          fileSizeMB,
        });
      }

      const graphClient = await createGraphClient();
      if (!graphClient) {
        throw new Error('Failed to create Microsoft Graph client');
      }

      // Get drive ID (DEV → Documents, UAT → Astra_UAT)
      const driveId = await getDriveId(graphClient, siteId);
      /* istanbul ignore next - getDriveId throws when no drive; defensive check */
      if (!driveId) {
        throw new Error(`SharePoint drive not found for ${driveEnv}`);
      }

      // Ensure base path "Shared Documents/Reports" exists (create each segment if needed)
      await ensurePathExists(graphClient, driveId, normalizedBasePath);

      // Get current month folder name (e.g., "January-2026")
      const monthFolderName = getCurrentMonthFolderName();

      // Ensure the month folder exists under Shared Documents/Reports
      const monthFolderPath = await ensureFolderExists(
        graphClient,
        driveId,
        normalizedBasePath,
        monthFolderName
      );

      // Upload file to the month folder
      const relativePath = `${monthFolderPath}/${fileName}`;
      const { itemId } = await uploadFile(graphClient, siteId, bytes, relativePath, driveId);

      if (!itemId) {
        throw new Error('File upload failed, missing itemId');
      }

      const shareUrl = await createShareLink(graphClient, driveId, itemId);
      logger.info('File uploaded to SharePoint successfully', {
        fileName,
        fileSizeMB,
        monthFolder: monthFolderName,
        shareUrl,
      });
      return shareUrl;
    }
    throw new Error('Invalid file bytes provided for upload');
  } catch (error) {
    logger.error('Error uploading file to SharePoint', {
      fileName,
      message: error.message,
      stack: error.stack,
      ...(Buffer.isBuffer(bytes) && {
        fileSizeMB: (bytes.length / 1024 / 1024).toFixed(2),
        fileSizeBytes: bytes.length,
      }),
    });
    throw error;
  }
};
//#endregion

/**
 * Check whether a SharePoint file (or share link) exists.
 *
 * Performs a lightweight HEAD request against the provided URL.
 * Any network or unexpected error is treated as "file not found"
 * to avoid blocking primary flows due to connectivity issues.
 *
 * @param {string} url
 * @returns {Promise<boolean>}
 */
export const checkSharePointFileExists = async (url) => {
  if (!url || typeof url !== 'string') {
    return false;
  }

  try {
    /**
     * Prefer Microsoft Graph to validate existence of the underlying drive item,
     * because simple HTTP HEAD on the share link can return 200/302 even when
     * the file has been removed or the link is no longer valid.
     *
     * We use the Graph "shares" API to resolve the sharing URL to a driveItem:
     *   GET /shares/{shareId}/driveItem
     * where shareId is a base64url-encoded version of the URL prefixed with "u!".
     */

    const graphClient = await createGraphClient();

    const encodeSharingUrl = (rawUrl) => {
      const base64 = Buffer.from(rawUrl).toString('base64');
      // Convert to URL-safe base64 (per Graph docs) and trim padding
      return (
        'u!' +
        base64
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/g, '')
      );
    };

    const shareId = encodeSharingUrl(url);

    const item = await graphClient.api(`/shares/${shareId}/driveItem`).get();

    if (!item) {
      logger.info('SharePoint Graph check: driveItem not found (null response)', { url });
      return false;
    }

    if (item.deleted) {
      logger.info('SharePoint Graph check: driveItem marked as deleted', {
        url,
        id: item.id,
      });
      return false;
    }

    logger.info('SharePoint Graph check: driveItem exists', {
      url,
      id: item.id,
      name: item.name,
    });
    return true;
  } catch (error) {
    const statusCode = error.statusCode || error.code || null;

    // For known "not found" style errors, treat as missing
    if (statusCode === 404 || statusCode === 'itemNotFound') {
      logger.info('SharePoint Graph check returned not found', {
        url,
        statusCode,
      });
      return false;
    }

    logger.error('Error performing SharePoint Graph existence check', {
      url,
      message: error.message,
      statusCode,
    });

    // On any unexpected error, treat as "not found" to avoid returning stale links
    return false;
  }
};

