/**
 * Report Handlers Registration
 *
 * This file registers all report handlers with the report registry.
 * Each report type provides:
 * - fetchData: Function to fetch report data
 * - exportToExcel: Function to export data to Excel
 * - isEmptyCheck: Optional custom empty check function
 *
 * To add a new report:
 * 1. Import the data fetcher and Excel exporter functions
 * 2. Register the handler using registerReportHandler()
 */

import { registerReportHandler } from './report-registry.js';
import * as astraReportService from '../services/astra-report.service.js';
import { exportAstraReportToExcel } from '../../../utils/exportAstraReportToExcel.util.js';
import { fetchSampleAndPromoRows } from '../helper/sample-and-promo-report.helper.js';
import { exportSampleAndPromoReportToExcel } from '../../../utils/exportSampleAndPromoReportToExcel.util.js';
import {
  fetchDailyCallDetailRows,
  mergeDailyCallDetailRows,
} from '../helper/daily-call-detail-report.helper.js';
import { exportDailyCallDetailReportToExcel } from '../../../utils/exportDailyCallDetailReportToExcel.util.js';
import { fetchCallAndRcpaStatusRows } from '../helper/call-and-rcpa-status-report.helper.js';
import { exportCallAndRcpaStatusReportToExcel } from '../../../utils/exportCallAndRcpaStatusReportToExcel.util.js';
import { fetchRcpaRows } from '../helper/rcpa-report.helper.js';
import { exportRcpaReportToExcel } from '../../../utils/exportRcpaReportToExcel.util.js';
import { fetchMvReportRowCount } from '../helper/fetchMvReportRows.helper.js';
import { fetchHcpMastersRows } from '../helper/hcp-masters-report.helper.js';
import { exportCampaignDetailReportToExcel } from '../../../utils/exportCampaignDetailReportToExcel.util.js';
import { exportHcpMastersReportToExcelFourSheets } from '../../../utils/exportHcpMastersReportToExcel.util.js';
import {
  fetchCampaignDetailRows,
  mergeCampaignDetailRows,
} from '../helper/campaign-detail-report.helper.js';
import { fetchChemistMastersRows } from '../helper/chemist-masters.helper.js';
import { exportChemistMastersToExcel } from '../../../utils/exportChemistMastersToExcel.util.js';

/**
 * Register Astra Report Handler
 */
registerReportHandler('astra_report', {
  /**
   * Fetch Astra report data
   * @param {string} email - User email
   * @param {Object} filters - Query filters
   * @param {string} role - User role
   * @param {Object} hierarchy - User hierarchy
   * @returns {Promise<Object>} Report data
   */
  fetchData: async (email, filters, role, hierarchy) => {
    const month = filters.month || filters.MONTH || null;
    const { data } = await astraReportService.getAstraReportList(
      email,
      month,
      role,
      hierarchy,
      filters
    );
    return data;
  },

  /**
   * Export Astra report to Excel
   * @param {Object} data - Report data
   * @param {Array} astraSfeKeys - Astra SFE keys for dynamic columns (optional, will fetch if not provided)
   * @param {Object} [filters] - Optional filters (month, division) used when fetching keys
   * @returns {Promise<{filePath: string, fileName: string}>}
   */
  exportToExcel: async (data, astraSfeKeys, filters) => {
    // Use provided keys if available, otherwise fetch them with time_key and division filters
    let keys = astraSfeKeys;
    if (!keys || keys.length === 0) {
      const { data: fetchedKeys } = await astraReportService.getAstraSfeKeys(filters || {});
      keys = fetchedKeys || [];
    }
    return exportAstraReportToExcel(data, keys);
  },

  /**
   * Check if Astra report data is empty
   * @param {Object} data - Report data
   * @returns {boolean}
   */
  isEmptyCheck: (data) => {
    return Object.values(data || {}).every(
      (section) => Array.isArray(section?.rows) && section.rows.length === 0
    );
  },

  /**
   * Get Astra report record count (sum across MV segments)
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    const month = filters.month || filters.MONTH || null;
    return astraReportService.getAstraReportRecordCount(email, month, role, hierarchy, filters);
  },
});

/**
 * Register Sample and Promo Report Handler
 */
registerReportHandler('sample_and_promo', {
  /**
   * Fetch Sample and Promo report data
   * @param {string} email - User email (not used for filtering, admin gets all)
   * @param {Object} filters - Query filters
   * @param {string} role - User role (not used for filtering, admin gets all)
   * @param {Object} hierarchy - User hierarchy (not used for filtering, admin gets all)
   * @returns {Promise<Array>} Report rows
   */
  fetchData: async (email, filters, role, hierarchy) => {
    // Note: For sample_and_promo, admin users get all records
    // The filtering is done in fetchSampleAndPromoRows based on filters only
    return fetchSampleAndPromoRows(email, filters, role, hierarchy);
  },

  /**
   * Export Sample and Promo report to Excel
   * @param {Array} rows - Report rows
   * @returns {Promise<{filePath: string, fileName: string}>}
   */
  exportToExcel: async (rows) => {
    return exportSampleAndPromoReportToExcel(rows);
  },

  /**
   * Check if Sample and Promo report data is empty
   * @param {Array} rows - Report rows
   * @returns {boolean}
   */
  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  /**
   * Get Sample and Promo report record count
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_sample_and_promo_report',
      positionColumn: 'tm_position_id',
      reportName: 'Sample and Promo Report',
      filterColumns: {
        tm: 'tm_position_id',
        sm: 'sm_position_id',
        rsm: 'rsm_position_id',
        asm: 'asm_position_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'division_name',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register HCP Masters Report Handler
 */
registerReportHandler('hcp_masters', {
  /**
   * Fetch HCP Masters report data
   * @param {string} email - User email used for hierarchy-based filtering
   * @param {Object} filters - Query filters
   * @param {string} role - User role
   * @param {Object} hierarchy - User hierarchy
   * @returns {Promise<Array>} Report rows
   */
  fetchData: async (email, filters, role, hierarchy) => {
    // No pivoting/aggregation; directly return MV rows
    return fetchHcpMastersRows(email, filters, role, hierarchy);
  },

  /**
   * Export HCP Masters report to Excel (single-sheet, dynamic columns from MV rows).
   * @returns {Promise<{ filePath: string, fileName: string }>}
   */
  exportToExcel: async (rows) => {
    return exportHcpMastersReportToExcelFourSheets(rows);
  },

  /**
   * Check if HCP Masters report data is empty
   * @param {Array} rows - Report rows
   * @returns {boolean}
   */
  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  /**
   * Get HCP Masters report record count
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_hcp_masters',
      positionColumn: 'emp_position_cd',
      reportName: 'HCP Masters',
      filterColumns: {
        tm: 'emp_position_cd',
        sm: 'sm_alignment_id',
        rsm: 'rsm_alignment_id',
        asm: 'asm_alignment_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'emp_division',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register Daily Call Detail Report Handler
 */
registerReportHandler('daily_call_report', {
  /**
   * Fetch Daily Call Detail report data
   * @param {string} email - User email used for hierarchy-based filtering
   * @param {Object} filters - Query filters
   * @param {string} role - User role (not used for filtering, admin gets all)
   * @param {Object} hierarchy - User hierarchy (not used for filtering, admin gets all)
   * @returns {Promise<Array>} Report rows
   */
  fetchData: async (email, filters, role, hierarchy) => {
    // Filtering is handled via filters (e.g., TIME_KEY range) + email-based hierarchy filter in MV
    const rows = await fetchDailyCallDetailRows(email, filters, role, hierarchy);
    // Merge rows by (time_key, emp_position_code, drl_customer_oce_id, cegedim_event_id); other columns with same value kept, different values joined with ","
    return mergeDailyCallDetailRows(rows);
  },

  /**
   * Export Daily Call Detail report to Excel
   * @param {Array} rows - Report rows
   * @returns {Promise<{filePath: string, fileName: string}>}
   */
  exportToExcel: async (rows) => {
    return exportDailyCallDetailReportToExcel(rows);
  },

  /**
   * Check if Daily Call Detail report data is empty
   * @param {Array} rows - Report rows
   * @returns {boolean}
   */
  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  /**
   * Get Daily Call Detail report record count
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_daily_call_detail_report',
      positionColumn: 'emp_position_code',
      reportName: 'Daily Call Detail Report',
      filterColumns: {
        tm: 'emp_position_code',
        sm: 'sm_alignment_id',
        rsm: 'rsm_alignment_id',
        asm: 'asm_alignment_id',
        nsm: 'nsm_alignment_id',
        dh: 'dh_alignment_id',
        vh: 'vh_alignment_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'emp_division',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register Call and RCPA Status Report Handler
 */
registerReportHandler('call_and_rcpa_report', {
  /**
   * Fetch Call and RCPA Status report data
   * @param {string} email - User email used for hierarchy-based filtering
   * @param {Object} filters - Query filters
   * @param {string} role - User role (not used for filtering, admin gets all)
   * @param {Object} hierarchy - User hierarchy
   * @returns {Promise<Array>} Report rows
   */
  fetchData: async (email, filters, role, hierarchy) => {
    // Filtering is handled via filters (e.g., TIME_KEY range) + email-based hierarchy filter in MV
    return fetchCallAndRcpaStatusRows(email, filters, role, hierarchy);
  },

  /**
   * Export Call and RCPA Status report to Excel or CSV (ADMIN → CSV, other roles → XLSX)
   * @param {Array} rows - Report rows
   * @param {*} _additionalData - Unused for this report
   * @param {*} _filters - Unused for this report
   * @param {{ role?: string }} [context] - User role; ADMIN gets CSV export
   * @returns {Promise<{filePath: string, fileName: string}>}
   */
  exportToExcel: async (rows, _additionalData, _filters, context) => {
    const isAdmin = context?.role === 'ADMIN';
    return exportCallAndRcpaStatusReportToExcel(rows, {
      exportFormat: isAdmin ? 'csv' : 'xlsx',
    });
  },

  /**
   * Check if Call and RCPA Status report data is empty
   * @param {Array} rows - Report rows
   * @returns {boolean}
   */
  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  /**
   * Get Call and RCPA Status report record count
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_call_and_rcpa_status_report',
      positionColumn: 'emp_position_cd',
      reportName: 'Call and RCPA Status Report',
      filterColumns: {
        tm: 'emp_position_cd',
        sm: 'sm_alignment_id',
        asm: 'asm_alignment_id',
        rsm: 'rsm_alignment_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'emp_division',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register Campaign Detail Report Handler
 */
registerReportHandler('campaign_detail', {
  fetchData: async (email, filters, role, hierarchy) => {
    const rows = await fetchCampaignDetailRows(email, filters, role, hierarchy);
    return mergeCampaignDetailRows(rows);
  },

  exportToExcel: async (rows) => {
    return exportCampaignDetailReportToExcel(rows);
  },

  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_campaign_report',
      positionColumn: 'tm_position_id',
      reportName: 'Campaign Detail Report',
      filterColumns: {
        tm: 'tm_position_id',
        sm: 'sm_position_id',
        rsm: 'rsm_position_id',
        asm: 'asm_position_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'division_name',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register Chemist Masters Report Handler
 */
registerReportHandler('chemist_masters', {
  fetchData: async (email, filters, role, hierarchy) => {
    return fetchChemistMastersRows(email, filters, role, hierarchy);
  },

  exportToExcel: async (rows) => {
    return exportChemistMastersToExcel(rows);
  },

  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  getRecordCount: async (email, filters, role, hierarchy) => {
    return fetchMvReportRowCount(email, filters, role, hierarchy, {
      tableName: 'mv_chemist_masters',
      positionColumn: 'emp_position_code',
      reportName: 'Chemist Masters Report',
      filterColumns: {
        tm: 'emp_position_code',
        rsm: 'rsm_alignment_id',
        asm: 'asm_alignment_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'emp_division',
      clusterColumn: 'vertical',
    });
  },
});

/**
 * Register RCPA Report Handler
 */
registerReportHandler('rcpa', {
  /**
   * Fetch RCPA report data
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<Array>}
   */
  fetchData: async (email, filters, role, hierarchy) => {
    return fetchRcpaRows(email, filters, role, hierarchy);
  },

  /**
   * Export RCPA report to Excel or CSV
   * @param {Array} rows
   * @param {*} _additionalData
   * @param {*} _filters
   * @param {{ role?: string }} [context]
   * @returns {Promise<{filePath: string, fileName: string}>}
   */
  exportToExcel: async (rows, _additionalData, _filters, context) => {
    const isAdmin = context?.role === 'ADMIN';
    return exportRcpaReportToExcel(rows);
  },

  /**
   * Check if RCPA report data is empty
   * @param {Array} rows
   * @returns {boolean}
   */
  isEmptyCheck: (rows) => {
    return !Array.isArray(rows) || rows.length === 0;
  },

  /**
   * Get RCPA report record count
   * @param {string} email
   * @param {Object} filters
   * @param {string} role
   * @param {Object} hierarchy
   * @returns {Promise<number>}
   */
  getRecordCount: async (email, filters, role, hierarchy) => {
    const safeFilters = { ...(filters || {}) };
    delete safeFilters.month;
    delete safeFilters.MONTH;

    return fetchMvReportRowCount(email, safeFilters, role, hierarchy, {
      tableName: 'mv_rcpa_report_s3',
      positionColumn: 'tm_position',
      reportName: 'RCPA Report',
      filterColumns: {
        tm: 'tm_position',
        sm: 'sm_position_id',
        rsm: 'rsm_position_id',
        asm: 'asm_position_id',
      },
      divisionCodeColumn: 'division_code',
      divisionNameColumn: 'division',
      clusterColumn: 'vertical',
    });
  },
});
