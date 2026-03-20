/**
 * Fetches excluded division codes for Astra Report from site_settings.
 * Used by mv-astra-report.service to build dynamic division_code NOT IN (...) clauses.
 */
import { getSiteSettings } from '../../reports/services/site-settings.service.js';
import logger from '../../../utils/logger.js';

export const ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY = 'astra_report_excluded_division_codes';
export const DEFAULT_EXCLUDED_DIVISION_CODES = ['7786', '77', '86'];

/**
 * Get excluded division codes from site_settings. Returns trimmed non-empty codes;
 * falls back to DEFAULT_EXCLUDED_DIVISION_CODES if setting missing or invalid.
 * @returns {Promise<string[]>}
 */
export const getExcludedDivisionCodes = async () => {
  try {
    const settingsMap = await getSiteSettings([ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY]);
    const raw = settingsMap?.[ASTRA_REPORT_EXCLUDED_DIVISION_CODES_KEY];
    if (raw == null || typeof raw !== 'string') {
      return [...DEFAULT_EXCLUDED_DIVISION_CODES];
    }
    const codes = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return codes.length === 0 ? [...DEFAULT_EXCLUDED_DIVISION_CODES] : codes;
  } catch (err) {
    logger.warn('Failed to load astra_report_excluded_division_codes, using default', {
      error: err.message,
    });
    return [...DEFAULT_EXCLUDED_DIVISION_CODES];
  }
};
