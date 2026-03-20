/**
 * Report Key Mapper Utility
 * Maps API report_key values to report_master table keys
 */

/**
 * Maps API report_key to the corresponding key in report_master table
 * @param {string} reportKey - Report key from API request
 * @returns {string|null} - Mapped report key for report_master table, or null if not found
 */
export const mapReportKeyToReportMaster = (reportKey) => {
  if (!reportKey || typeof reportKey !== 'string') {
    return null;
  }

  // Mapping from API report_key to report_master key
  const reportKeyMap = {
    // API key -> DB report_master key
    'hcp_masters': 'hcp_masters',
    'chemist_masters': 'chemist_masters',
    'sample_and_promo': 'sample_and_promo',
    'sample-and-promo-report': 'sample_and_promo',
    'astra-report': 'astra_report',
    'daily_call_report': 'daily_call_report',
    'daily-call-detail': 'daily_call_report',
    'call_and_rcpa_report': 'call_and_rcpa_report',
    'call-and-rcpa-status-report': 'call_and_rcpa_report',
    'brand_exposure': 'brand_exposure',
    'campaign_detail': 'campaign_detail',
    'rcpa': 'rcpa',
    'mtp_adherence': 'mtp_adherence',
  };

  // Return mapped key or the original key if not in map (fallback)
  return reportKeyMap[reportKey] || reportKey;
};

