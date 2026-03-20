import logger from '../utils/logger.js';
import db from '../models/index.js';
import { getSiteSettings } from '../modules/site-settings/services/site-setting.service.js';
import { executeReportWithQueue } from '../modules/reports/core/report-handler.base.js';
import { DEFAULT_ROUTE_VERSION } from '../config/export.config.js';

/**
 * Load and normalize admin cache seed configuration from site_settings.
 *
 * Expected keys:
 * - admin_cache_seed_enabled: '1' | '0'
 * - admin_cache_admin_email: string (required when enabled)
 * - admin_cache_seed_filters_override: JSON array (optional)
 * - admin_cache_seed_reports_override: JSON array of report keys (optional)
 * - available_filters: JSON array (fallback for filters when override is not provided)
 */
const loadAdminCacheSeedConfig = async () => {
  const SETTINGS_KEYS = [
    'admin_cache_seed_enabled',
    'admin_cache_admin_email',
    'admin_cache_seed_filters_override',
    'admin_cache_seed_reports_override',
    'available_filters',
  ];

  const siteSettingsResult = await getSiteSettings(SETTINGS_KEYS);
  const siteSettingsRows = siteSettingsResult?.data || [];

  const settingsMap = siteSettingsRows.reduce((acc, row) => {
    const { key, value } = row;
    acc[key] = value;
    return acc;
  }, {});

  const enabled = settingsMap.admin_cache_seed_enabled === '1';
  const adminEmailRaw = settingsMap.admin_cache_admin_email || '';
  const adminEmail = typeof adminEmailRaw === 'string' ? adminEmailRaw.trim() : '';

  // Parse reports override (optional)
  let reportsOverride = null;
  if (settingsMap.admin_cache_seed_reports_override) {
    try {
      const parsed = JSON.parse(settingsMap.admin_cache_seed_reports_override);
      if (Array.isArray(parsed)) {
        reportsOverride = parsed.filter((v) => typeof v === 'string' && v.trim() !== '');
      }
    } catch (error) {
      logger.warn('admin_cache_seed_reports_override has invalid JSON, ignoring override', {
        error: error.message,
      });
    }
  }

  // Parse filters override (optional)
  let filters = [];
  if (settingsMap.admin_cache_seed_filters_override) {
    try {
      const parsed = JSON.parse(settingsMap.admin_cache_seed_filters_override);
      if (Array.isArray(parsed)) {
        filters = parsed;
      }
    } catch (error) {
      logger.warn('admin_cache_seed_filters_override has invalid JSON, falling back to available_filters', {
        error: error.message,
      });
    }
  }

  // Fallback to available_filters when no valid override is present
  if (!filters.length && settingsMap.available_filters) {
    try {
      const parsed = JSON.parse(settingsMap.available_filters);
      if (Array.isArray(parsed)) {
        filters = parsed;
      }
    } catch (error) {
      logger.warn('available_filters in site_settings has invalid JSON, no filters will be used for admin cache seed', {
        error: error.message,
      });
    }
  }

  return {
    enabled,
    adminEmail,
    filters,
    reportsOverride,
  };
};

const getReportKeysForAdminSeed = async (explicitReportKeys, reportsOverride) => {
  if (Array.isArray(reportsOverride) && reportsOverride.length > 0) {
    return reportsOverride;
  }

  try {
    let candidateKeys = [];

    if (Array.isArray(explicitReportKeys) && explicitReportKeys.length > 0) {
      // Normalize explicit keys
      const normalizedExplicit = Array.from(
        new Set(
          explicitReportKeys
            .map((k) => (typeof k === 'string' ? k.trim() : ''))
            .filter((k) => k !== '')
        )
      );

      if (!normalizedExplicit.length) {
        return [];
      }

      // Respect ADMIN mappings and is_active flag even for explicit keys
      const mappingRows = await db.UserGroupReportMapping.findAll({
        where: {
          group_name: 'ADMIN',
          is_active: true,
          report_key: normalizedExplicit,
        },
        attributes: ['report_key'],
        raw: true,
      });

      candidateKeys = Array.from(
        new Set(
          mappingRows
            .map((m) => m.report_key)
            .filter((k) => typeof k === 'string' && k.trim() !== '')
        )
      );
    } else {
      // Get report keys where ADMIN group has access (no explicit override)
      const mappingRows = await db.UserGroupReportMapping.findAll({
        where: {
          group_name: 'ADMIN',
          is_active: true,
        },
        attributes: ['report_key'],
        raw: true,
      });

      candidateKeys = Array.from(
        new Set(
          mappingRows
            .map((m) => m.report_key)
            .filter((k) => typeof k === 'string' && k.trim() !== '')
        )
      );
    }

    if (!candidateKeys.length) {
      return [];
    }

    // Ensure only active reports from report_master are used
    const activeReports = await db.ReportMaster.findAll({
      where: {
        is_active: true,
        key: candidateKeys,
      },
      attributes: ['key'],
      raw: true,
    });

    const keys = Array.from(
      new Set(
        activeReports
          .map((r) => r.key)
          .filter((k) => typeof k === 'string' && k.trim() !== '')
      )
    );

    return keys;
  } catch (error) {
    logger.error('Failed to load report keys for admin cache seed', {
      error: error.message,
      stack: error.stack,
    });
    return [];
  }
};

/**
 * Seed admin request cache for configured reports and filters.
 *
 * This function:
 * - Reads configuration from site_settings.
 * - Determines which reports and filter options to use.
 * - For each (report_key, filter_option) pair, executes the report as admin
 *   via the normal export queue flow (executeReportWithQueue).
 *
 * All cache-related behavior (cached_requests insert/update, is_admin flag, etc.)
 * is handled by the existing caching and export job services.
 */
export const seedAdminRequestCacheForReports = async (reportKeysOverride = []) => {
  const { enabled, adminEmail, filters, reportsOverride } = await loadAdminCacheSeedConfig();

  if (!enabled) {
    logger.info('Admin cache seed is disabled via site_settings (admin_cache_seed_enabled !== "1")');
    return;
  }

  if (!adminEmail) {
    logger.warn(
      'Admin cache seed is enabled but admin_cache_admin_email is not configured or empty. Skipping admin cache seed.'
    );
    return;
  }

  // Expect filters array with objects like { filter_option_key: 'current_month', ... }
  const monthOptions = Array.isArray(filters)
    ? filters
        .map((f) => f?.filter_option_key)
        .filter((key) => typeof key === 'string' && key.trim() !== '')
    : [];

  if (!monthOptions.length) {
    logger.warn(
      'Admin cache seed has no valid filter options (filter_option_key) from site_settings. Skipping admin cache seed.'
    );
    return;
  }

  const reportKeys = await getReportKeysForAdminSeed(reportKeysOverride, reportsOverride);

  if (!reportKeys.length) {
    logger.warn('Admin cache seed found no report keys to process. Skipping admin cache seed.');
    return;
  }

  logger.info('Starting admin request cache seed for reports', {
    adminEmail,
    reportCount: reportKeys.length,
    filterOptionCount: monthOptions.length,
  });

  for (const reportKey of reportKeys) {
    for (const monthKey of monthOptions) {
      const filtersForExecution = {
        month: monthKey,
      };

      try {
        await executeReportWithQueue({
          email: adminEmail,
          filters: filtersForExecution,
          reportKey,
          routeVersion: DEFAULT_ROUTE_VERSION,
        });

        logger.info('Admin cache seed execution completed for combination', {
          reportKey,
          monthKey,
        });
      } catch (error) {
        logger.warn('Admin cache seed execution failed for combination', {
          reportKey,
          monthKey,
          error: error.message,
        });
        // Continue with next combination without failing the whole seed process
      }
    }
  }

  logger.info('Admin request cache seed completed for all configured reports and filters', {
    reportCount: reportKeys.length,
    filterOptionCount: monthOptions.length,
  });
};


