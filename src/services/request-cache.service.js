import db from '../models/index.js';
import logger from '../utils/logger.js';
import { checkSharePointFileExists } from '../utils/sharepoint.util.js';

const { CachedRequest, ArchivedRequest, sequelize } = db;

/** Filter keys used for cache: always store and compare this full set so cache hits work consistently. */
const CACHE_FILTER_KEYS = [
  'month',
  'ih',
  'vh',
  'dh',
  'nsm',
  'sm',
  'rsm',
  'asm',
  'tm',
  'division',
  'cluster',
];

/**
 * Normalize values for case-insensitive cache comparison.
 * - email and reportKey are lowercased and trimmed
 * - all string values inside filters (recursively) are lowercased
 * - filters are canonicalized to always include month, sm, rsm, asm, tm, division, cluster
 *   (missing keys default to [] so cache store/lookup use the same shape)
 */
const normalizeCacheParams = ({ email, reportKey, filters = {}, isAdmin }) => {
  const normalizedEmail =
    typeof email === 'string' && email.trim() !== '' ? email.trim().toLowerCase() : null;
  const normalizedReportKey =
    typeof reportKey === 'string' && reportKey.trim() !== ''
      ? reportKey.trim().toLowerCase()
      : null;

  const normalizeValue = (value) => {
    if (typeof value === 'string') {
      return value.toLowerCase();
    }
    if (Array.isArray(value)) {
      return value.map((v) => normalizeValue(v));
    }
    if (value && typeof value === 'object') {
      const result = {};
      for (const [k, v] of Object.entries(value)) {
        result[k] = normalizeValue(v);
      }
      return result;
    }
    return value;
  };

  const rawNormalized = normalizeValue(filters || {});

  // Canonicalize filters so we always store and compare the full set (month + sm, rsm, asm, tm, division, cluster)
  const normalizedFilters = {};
  for (const key of CACHE_FILTER_KEYS) {
    if (key === 'month') {
      normalizedFilters.month =
        typeof rawNormalized.month === 'string'
          ? rawNormalized.month.trim().toLowerCase()
          : (rawNormalized.month ?? '');
    } else {
      normalizedFilters[key] = Array.isArray(rawNormalized[key]) ? rawNormalized[key] : [];
    }
  }

  return {
    email: normalizedEmail,
    reportKey: normalizedReportKey,
    filters: normalizedFilters,
    isAdmin,
  };
};

/**
 * Find a duplicate cached request based on role/admin logic.
 *
 * For non-admin users: user_email + report_key + filters + is_admin
 * For admin users:     report_key + filters + is_admin (ignore user_email)
 *
 * Uses a parameterized raw query for filters so PostgreSQL JSONB equality
 * is used directly (avoids Sequelize generating #>> path = ARRAY[] which
 * causes "cannot determine type of empty array").
 *
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.reportKey
 * @param {Object} params.filters
 * @param {boolean} params.isAdmin
 * @returns {Promise<Object|null>}
 */
export const findDuplicateCachedRequest = async ({ email, reportKey, filters = {}, isAdmin }) => {
  const normalized = normalizeCacheParams({ email, reportKey, filters, isAdmin });

  const replacements = {
    report_key: normalized.reportKey,
    is_admin: normalized.isAdmin,
    filters_json: JSON.stringify(normalized.filters),
  };

  const andClauses = [
    'report_key = :report_key',
    'is_admin = :is_admin',
    'filters = :filters_json::jsonb',
  ];
  if (!normalized.isAdmin) {
    andClauses.push('user_email = :user_email');
    replacements.user_email = normalized.email;
  }

  const rows = await sequelize.query(
    `SELECT id, user_email, report_key, filters, request_date, sharepoint_url, filename, is_admin, created_at, updated_at
     FROM "gg_india_sfe"."cached_requests"
     WHERE ${andClauses.join(' AND ')}
     ORDER BY created_at DESC
     LIMIT 1`,
    {
      replacements,
      type: sequelize.QueryTypes.SELECT,
    }
  );

  return rows.length > 0 ? rows[0] : null;
};

/**
 * Insert a new cached request row (on cache miss).
 *
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.reportKey
 * @param {Object} params.filters
 * @param {boolean} params.isAdmin
 * @returns {Promise<void>}
 */
export const createCachedRequest = async ({ email, reportKey, filters = {}, isAdmin }) => {
  const normalized = normalizeCacheParams({ email, reportKey, filters, isAdmin });

  try {
    await CachedRequest.create({
      // Always store the requesting user's email (including admins) for auditability.
      // Duplicate detection includes is_admin to prevent cross-contamination between admin and non-admin caches.
      user_email: normalized.email,
      report_key: normalized.reportKey,
      filters: normalized.filters,
      is_admin: normalized.isAdmin, // Store is_admin flag
      // Explicitly store full timestamp of the request (matches TIMESTAMP column in DB)
      request_date: new Date(),
      sharepoint_url: null,
    });

    logger.info('Request cache miss - created new cached_requests row', {
      email: normalized.email,
      report_key: normalized.reportKey,
      isAdmin: normalized.isAdmin,
    });
  } catch (error) {
    logger.error('Error creating cached_requests entry', {
      email,
      report_key: reportKey,
      isAdmin,
      error: error.message,
      stack: error.stack,
    });
    // Do not block main flow on cache write failure
  }
};

/**
 * Main entry used by report execution flow BEFORE enqueuing a new export job.
 *
 * 1. Look for duplicate cached request.
 * 2. If found with sharepoint_url:
 *    - Validate via SharePoint HEAD.
 *    - If exists: return cached response (no new job).
 *    - If not: delete stale cache and treat as miss.
 * 3. If found without sharepoint_url: treat as stale/miss and delete.
 * 4. On miss: create new cached_requests row and continue normal flow.
 *
 * Returns:
 *   - { fromCache: true, sharepoint_url }  → caller MUST skip job enqueue
 *   - null                                 → caller should proceed with job enqueue
 *
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.reportKey
 * @param {Object} params.filters
 * @param {boolean} params.isAdmin
 * @returns {Promise<{fromCache: boolean, sharepoint_url: string|null}|null>}
 */
export const handleRequestCachingOnEnqueue = async ({
  email,
  reportKey,
  filters = {},
  isAdmin,
}) => {
  const normalized = normalizeCacheParams({ email, reportKey, filters, isAdmin });

  try {
    const existing = await findDuplicateCachedRequest(normalized);

    if (existing) {
      logger.info('Request cache hit detected', {
        email: normalized.email,
        report_key: normalized.reportKey,
        isAdmin: normalized.isAdmin,
        cached_request_id: existing.id,
      });

      // No SharePoint URL stored - treat as stale/miss and cleanup
      if (!existing.sharepoint_url) {
        logger.info('Cached request has no sharepoint_url, treating as stale and deleting', {
          cached_request_id: existing.id,
        });

        await CachedRequest.destroy({ where: { id: existing.id } });
        // Fall through to "miss" behavior (create new row below)
      } else {
        // Validate the existing SharePoint URL
        const exists = await checkSharePointFileExists(existing.sharepoint_url);

        if (exists) {
          logger.info('Request cache hit - SharePoint file exists, reusing cached URL', {
            email,
            report_key: reportKey,
            isAdmin,
            cached_request_id: existing.id,
          });

          return {
            fromCache: true,
            sharepoint_url: existing.sharepoint_url,
            filename: existing.filename || null,
          };
        }

        // Stale SharePoint link - delete cached row
        logger.warn('Request cache stale - SharePoint file not found, deleting cached entry', {
          email: normalized.email,
          report_key: normalized.reportKey,
          isAdmin: normalized.isAdmin,
          cached_request_id: existing.id,
        });

        await CachedRequest.destroy({ where: { id: existing.id } });
      }
    } else {
      logger.info('Request cache miss (no existing cached_requests row)', {
        email: normalized.email,
        report_key: normalized.reportKey,
        isAdmin: normalized.isAdmin,
      });
    }

    // Cache miss path - create new cached_requests entry
    await createCachedRequest(normalized);

    return null;
  } catch (error) {
    logger.error('Error handling request cache on enqueue', {
      email: normalized.email,
      report_key: normalized.reportKey,
      isAdmin: normalized.isAdmin,
      error: error.message,
      stack: error.stack,
    });
    // Any cache error must not break primary export flow
    return null;
  }
};

/**
 * Update cached_requests.sharepoint_url and filename after successful report generation.
 *
 * Called from export job completion path.
 *
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.reportKey
 * @param {Object} params.filters
 * @param {boolean} params.isAdmin
 * @param {string} params.sharepointUrl
 * @param {string} params.filename
 * @returns {Promise<void>}
 */
export const updateCachedRequestSharePointUrl = async ({
  email,
  reportKey,
  filters = {},
  isAdmin,
  sharepointUrl,
  filename = null,
}) => {
  if (!sharepointUrl) {
    return;
  }

  const normalized = normalizeCacheParams({ email, reportKey, filters, isAdmin });

  try {
    const existing = await findDuplicateCachedRequest(normalized);

    if (!existing) {
      logger.warn(
        'No matching cached_requests row found when trying to update sharepoint_url (possibly already invalidated or cleaned up)',
        {
          email: normalized.email,
          report_key: normalized.reportKey,
          isAdmin: normalized.isAdmin,
        }
      );
      return;
    }

    const updateData = {
      sharepoint_url: sharepointUrl,
      updated_at: new Date(),
    };

    if (filename) {
      updateData.filename = filename;
    }

    await CachedRequest.update(updateData, {
      where: { id: existing.id },
    });

    logger.info(
      'Updated cached_requests.sharepoint_url and filename after successful export generation',
      {
        cached_request_id: existing.id,
        report_key: reportKey,
        filename,
      }
    );
  } catch (error) {
    logger.error('Error updating cached_requests.sharepoint_url and filename', {
      email: normalized.email,
      report_key: normalized.reportKey,
      isAdmin: normalized.isAdmin,
      error: error.message,
      stack: error.stack,
    });
  }
};

/**
 * Invalidate cache for a specific report_key after a successful view refresh.
 *
 * Moves rows from cached_requests → archived_requests in a single transaction
 * and then deletes them from cached_requests.
 *
 * @param {string} reportKey
 * @returns {Promise<void>}
 */
export const invalidateCacheForReportKey = async (reportKey) => {
  const schema = 'gg_india_sfe';

  const transaction = await sequelize.transaction();

  try {
    // Move rows into archived_requests
    await sequelize.query(
      `
      INSERT INTO "${schema}"."archived_requests"
        (user_email, report_key, filters, request_date, sharepoint_url, filename, is_admin, created_at, updated_at)
      SELECT
        user_email,
        report_key,
        filters,
        request_date,
        sharepoint_url,
        filename,
        is_admin,
        created_at,
        updated_at
      FROM "${schema}"."cached_requests"
      WHERE report_key = :reportKey;
    `,
      {
        replacements: { reportKey },
        transaction,
      }
    );

    // Delete from cached_requests
    const [deleteResult] = await sequelize.query(
      `
      DELETE FROM "${schema}"."cached_requests"
      WHERE report_key = :reportKey;
    `,
      {
        replacements: { reportKey },
        transaction,
      }
    );

    await transaction.commit();

    logger.info('Request cache invalidated due to materialized view refresh', {
      report_key: reportKey,
      deleted_count: deleteResult?.rowCount ?? undefined,
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error invalidating request cache for report_key', {
      report_key: reportKey,
      error: error.message,
      stack: error.stack,
    });
  }
};
