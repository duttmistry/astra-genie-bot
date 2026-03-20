import logger from '../../../utils/logger.js';
import {
  getSampleAndPromoReport,
  getChemistMastersReport,
  getDailyCallDetailReport,
  getCallAndRcpaStatusReport,
  getRcpaReport,
  getAstraReport,
  getHcpMastersReport,
  getCampaignDetailReport,
} from '../helper/index.js';
import db from '../../../models/index.js';
import { Op, Sequelize } from 'sequelize';
import { normalizeEmail, emailWhere } from '../../../utils/astra-report.util.js';
import { getHierarchyFilterOptions } from '../../../utils/hierarchy-filters.util.js';
import { getSiteSettings } from '../services/site-settings.service.js';
import dayjs from 'dayjs';
import { MONTHLY_SCHEDULE_OPTIONS } from '../../../utils/schedule-monthly-options.config.js';
import {
  MAX_SCHEDULE_OPTIONS_PER_MONTHLY,
  MAX_SCHEDULE_OPTIONS_PER_WEEKLY,
} from '../../schedule/constants/schedule.constants.js';

const DEFAULT_FILTER_ORDER = [
  'month',
  'cluster',
  'division',
  // 'ih',
  'vh',
  'dh',
  'nsm',
  'sm',
  'rsm',
  'asm',
  'tm',
];

/**
 * Role-wise lower hierarchy filters mapping.
 * Each role can only see hierarchy levels BELOW their own level (not including their own).
 * Division/Cluster shown only when user has multiple divisions.
 * Hierarchy order: IH => VH => DH => NSM => SM => RSM => ASM => TM
 */
const ROLE_LOWER_HIERARCHY_FILTERS = {
  ADMIN: ['vh', 'dh', 'nsm', 'sm', 'rsm', 'asm', 'tm'],
  IH: ['vh', 'dh', 'nsm', 'sm', 'rsm', 'asm', 'tm'],
  VH: ['dh', 'nsm', 'sm', 'rsm', 'asm', 'tm'],
  DH: ['nsm', 'sm', 'rsm', 'asm', 'tm'],
  NSM: ['sm', 'rsm', 'asm', 'tm'],
  SM: ['rsm', 'asm', 'tm'],
  RSM: ['asm', 'tm'],
  ASM: ['tm'],
  PSR: [],
  TM: [],
};

const DEFAULT_SCHEDULER_SUPPORTED_FREQUENCIES = ['daily', 'weekly', 'monthly'];

const DEFAULT_SCHEDULER_FREQUENCY_CONFIGS = {
  daily: {
    frequency: 'daily',
    is_scheduled: false,
    has_options: false,
    is_category_select: false,
    is_multi_select: false,
  },
  weekly: {
    frequency: 'weekly',
    is_scheduled: false,
    has_options: true,
    is_category_select: false,
    is_multi_select: true,
    max_select_limit: MAX_SCHEDULE_OPTIONS_PER_WEEKLY,
    options: [
      { option_key: 'monday', option_name: 'Monday', option_order: 1, is_selected: false },
      { option_key: 'tuesday', option_name: 'Tuesday', option_order: 2, is_selected: false },
      { option_key: 'wednesday', option_name: 'Wednesday', option_order: 3, is_selected: false },
      { option_key: 'thursday', option_name: 'Thursday', option_order: 4, is_selected: false },
      { option_key: 'friday', option_name: 'Friday', option_order: 5, is_selected: false },
      { option_key: 'saturday', option_name: 'Saturday', option_order: 6, is_selected: false },
      { option_key: 'sunday', option_name: 'Sunday', option_order: 7, is_selected: false },
    ],
  },
  monthly: {
    frequency: 'monthly',
    is_scheduled: false,
    has_options: true,
    is_category_select: true,
    max_select_limit: MAX_SCHEDULE_OPTIONS_PER_MONTHLY,
    is_multi_select: true,
    options: MONTHLY_SCHEDULE_OPTIONS.options,
  },
};

function deepClone(obj) {
  return obj == null ? obj : JSON.parse(JSON.stringify(obj));
}

function buildSchedulerForReport({
  reportKey,
  schedulesForReport,
  supportedFrequencies,
  frequencyConfigs,
}) {
  const baseSupportedFrequencies =
    Array.isArray(supportedFrequencies) && supportedFrequencies.length > 0
      ? supportedFrequencies
      : DEFAULT_SCHEDULER_SUPPORTED_FREQUENCIES;

  const baseFrequencyConfigs =
    frequencyConfigs && typeof frequencyConfigs === 'object'
      ? deepClone(frequencyConfigs)
      : deepClone(DEFAULT_SCHEDULER_FREQUENCY_CONFIGS);

  const scheduler = {
    is_scheduled: false,
    selected_frequency: null,
    schedule_delivery: {
      supported_delivery_types: [
        {
          delivery_type_key: 'summary',
          delivery_type_name: 'Summary',
          is_selected: false,
        },
        {
          delivery_type_key: 'entire_excel_report',
          delivery_type_name: 'Entire Excel Report',
          is_selected: false,
        },
      ],
    },
    supported_frequencies: baseSupportedFrequencies,
    frequency_configs: baseFrequencyConfigs,
  };

  if (!Array.isArray(schedulesForReport) || schedulesForReport.length === 0) {
    return scheduler;
  }

  scheduler.is_scheduled = true;

  // Use the first schedule as the "selected" frequency for high-level summary
  const firstFrequency = (schedulesForReport[0].frequency || '').toString().toLowerCase();
  scheduler.selected_frequency = firstFrequency || null;

  for (const sched of schedulesForReport) {
    const freqUpper = (sched.frequency || '').toString().toUpperCase();
    const freqKey = freqUpper.toLowerCase();

    if (scheduler.frequency_configs[freqKey]) {
      scheduler.frequency_configs[freqKey].is_scheduled = true;

      if (freqKey === 'weekly' && Array.isArray(scheduler.frequency_configs.weekly.options)) {
        const rawDow = (sched.day_of_week || '').toString().toLowerCase();
        if (rawDow) {
          const selectedKeys = rawDow
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean);
          if (selectedKeys.length) {
            scheduler.frequency_configs.weekly.options.forEach((opt) => {
              if (selectedKeys.includes(opt.option_key)) {
                opt.is_selected = true;
              }
            });
          }
        }
      }

      // For monthly, mark selected options based on day_of_month option_key(s) from DB
      if (freqKey === 'monthly' && scheduler.frequency_configs.monthly) {
        const rawDom = (sched.day_of_month || '').toString().toLowerCase();
        if (rawDom) {
          const selectedOptionKeys = rawDom
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean);
          if (
            selectedOptionKeys.length &&
            Array.isArray(scheduler.frequency_configs.monthly.options)
          ) {
            scheduler.frequency_configs.monthly.options.forEach((opt) => {
              if (selectedOptionKeys.includes(opt.option_key)) {
                opt.is_selected = true;
              }
            });
          }
        }
      }
    }

    const deliveryTypes = (sched.delivery_type || '')
      .toString()
      .split(',')
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);
    if (deliveryTypes.length) {
      scheduler.schedule_delivery.supported_delivery_types.forEach((dt) => {
        if (deliveryTypes.includes(dt.delivery_type_key)) {
          dt.is_selected = true;
        }
      });
    }
  }

  logger.debug('Built scheduler metadata for report', {
    reportKey,
    isScheduled: scheduler.is_scheduled,
    selectedFrequency: scheduler.selected_frequency,
  });

  return scheduler;
}

/**
 * Build merged available_filters and default_filters (month + hierarchy IH/VH/DH/NSM/SM/ASM/RSM/TM/Division/Cluster).
 * Role-based filter access - shows only LOWER hierarchy levels based on user's role:
 * ADMIN: vh, dh, nsm, sm, rsm, asm, tm | IH: vh, dh, nsm, sm, rsm, asm, tm | VH: dh, nsm, sm, rsm, asm, tm
 * DH: nsm, sm, rsm, asm, tm | NSM: sm, rsm, asm, tm | SM: rsm, asm, tm | RSM: asm, tm | ASM: tm | PSR/TM: (none)
 * Division/Cluster filters shown only when user has multiple divisions in their scope.
 * Filter order from site_settings.filter_order (default: month, cluster, division, sm, rsm, asm, tm)
 * @param {Array} monthOptions - Month options from site_settings available_filters
 * @param {Array} monthDefaultOptions - Default month option(s) from site_settings default_filters
 * @param {string|null} userEmail - User email for hierarchy-scoped filters
 * @param {Array} filterOrder - Filter keys order from site_settings.filter_order
 * @returns {Promise<{ availableFiltersFinal: Array, defaultFiltersFinal: Array }>}
 */
async function buildMergedFilters(monthOptions, monthDefaultOptions, userEmail, filterOrder = []) {
  const orderList =
    Array.isArray(filterOrder) && filterOrder.length > 0 ? filterOrder : DEFAULT_FILTER_ORDER;
  const getOrder = (key) => {
    const idx = orderList.indexOf(key);
    return idx >= 0 ? idx : 999;
  };

  const mergedAvailable = [
    {
      filter_key: 'month',
      filter_label: 'Month',
      is_multi_select: false,
      order: getOrder('month'),
      options: Array.isArray(monthOptions) ? monthOptions : [],
    },
  ];
  const mergedDefault = [
    {
      filter_key: 'month',
      filter_option_key:
        Array.isArray(monthDefaultOptions) && monthDefaultOptions.length > 0
          ? (monthDefaultOptions[0]?.filter_option_key ?? 'current_month')
          : 'current_month',
    },
  ];

  if (userEmail && typeof userEmail === 'string' && userEmail.trim() !== '') {
    try {
      // Default to current_month for hierarchy scope when building report filter list
      const hierarchyFilters = await getHierarchyFilterOptions(userEmail, 'current_month');
      const divisionOptions = hierarchyFilters.division ?? [];
      const hasMultipleDivisions = divisionOptions.length >= 3;

      // Get user's role from hierarchy filters (returned as _role)
      const userRole = hierarchyFilters._role ?? 'TM';
      const allowedLowerHierarchy = ROLE_LOWER_HIERARCHY_FILTERS[userRole] ?? [];

      // All hierarchy keys with labels
      const allHierarchyKeys = [
        { key: 'vh', label: 'VH' },
        { key: 'dh', label: 'DH' },
        { key: 'nsm', label: 'NSM' },
        { key: 'sm', label: 'SM' },
        { key: 'rsm', label: 'RSM' },
        { key: 'asm', label: 'ASM' },
        { key: 'tm', label: 'TM' },
      ];

      // Filter to only show lower hierarchy levels based on user's role
      const hierarchyKeys = allHierarchyKeys
        .filter(({ key }) => allowedLowerHierarchy.includes(key))
        .map(({ key, label }) => ({ key, label, requireMultipleDivisions: false }));

      // Add division (shown when multiple divisions); cluster only for ADMIN
      hierarchyKeys.push({ key: 'division', label: 'Division', requireMultipleDivisions: true });
      if (userRole === 'ADMIN') {
        hierarchyKeys.push({ key: 'cluster', label: 'Cluster', requireMultipleDivisions: true });
      }

      for (const { key, label, requireMultipleDivisions } of hierarchyKeys) {
        const options = hierarchyFilters[key] ?? [];
        const shouldInclude =
          options.length > 0 &&
          (!requireMultipleDivisions || (requireMultipleDivisions && hasMultipleDivisions));
        if (shouldInclude) {
          mergedAvailable.push({
            filter_key: key,
            filter_label: label,
            is_multi_select: true,
            order: getOrder(key),
            // options hidden; fetch via GET /filters/options with field_name and user_email
          });
          mergedDefault.push({ filter_key: key, filter_option_key: 'all' });
        }
      }
      mergedAvailable.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      const availableOrder = mergedAvailable.map((a) => a.filter_key);
      mergedDefault.sort(
        (a, b) => availableOrder.indexOf(a.filter_key) - availableOrder.indexOf(b.filter_key)
      );
      mergedAvailable.forEach((item, index) => {
        item.order = index + 1;
      });
    } catch (err) {
      logger.warn('Error merging hierarchy filters, continuing with month only', {
        userEmail,
        error: err?.message,
      });
    }
  }

  return { availableFiltersFinal: mergedAvailable, defaultFiltersFinal: mergedDefault };
}

/**
 * Execute report based on report_id and filters
 *
 * @param {Object} params
 * @param {string} params.email - User email from headers
 * @param {string} params.reportKey - Report type identifier (report_id)
 * @param {Object} params.filters - Query filters to apply for this report
 * @param {Object} [params.context] - Optional user context { role, hierarchy, isAdmin }
 * @returns {Promise<Object>} Report data with results
 */
export const executeReport = async ({ email, reportKey, filters = {}, context = {} }) => {
  try {
    if (!reportKey) {
      throw new Error('reportKey is required');
    }

    if (!email) {
      throw new Error('email is required');
    }

    logger.info('Executing report', {
      email,
      reportKey,
      hasFilters: Object.keys(filters).length > 0,
      hasContext: Object.keys(context || {}).length > 0,
      requestTime: Date.now(),
    });

    let result = null;

    try {
      // reportKey here is the normalized key from report_master (e.g., astra_report)
      // It has already been validated in the controller to exist and be active
      switch (reportKey) {
        case 'astra_report': {
          const astraData = await getAstraReport(email, filters, context);
          result = {
            ...astraData,
          };
          break;
        }

        case 'sample_and_promo': {
          const samplePromoData = await getSampleAndPromoReport(email, filters, context);
          result = {
            ...samplePromoData,
          };
          break;
        }

        case 'chemist_masters': {
          const chemistMastersData = await getChemistMastersReport(email, filters, context);
          result = {
            ...chemistMastersData,
          };
          break;
        }

        case 'daily_call_report': {
          const dailyCallData = await getDailyCallDetailReport(email, filters, context);
          result = {
            ...dailyCallData,
          };
          break;
        }

        case 'call_and_rcpa_report': {
          const callAndRcpaData = await getCallAndRcpaStatusReport(email, filters, context);
          result = {
            ...callAndRcpaData,
          };
          break;
        }

        case 'hcp_masters': {
          const hcpMastersData = await getHcpMastersReport(email, filters, context);
          result = {
            ...hcpMastersData,
          };
          break;
        }

        case 'campaign_detail': {
          const campaignDetailData = await getCampaignDetailReport(email, filters, context);
          result = {
            ...campaignDetailData,
          };
          break;
        }

        case 'rcpa': {
          const rcpaData = await getRcpaReport(email, filters, context);
          result = {
            ...rcpaData,
          };
          break;
        }

        default:
          logger.info('Unsupported report type requested', {
            reportKey,
            email,
            errorType: 'UNSUPPORTED_REPORT',
            message: 'The requested report type is not supported',
          });
          throw new Error(
            `Unsupported report_id: '${reportKey}'. This report exists in report_master but does not have a handler implementation. Supported report keys: astra_report, sample_and_promo, daily_call_report, call_and_rcpa_report, campaign_detail, hcp_masters, chemist_masters, rcpa`
          );
      }
    } catch (err) {
      // Check if it's already a user-friendly error (from helper functions)
      if (
        err.message.includes('not found in the system hierarchy') ||
        err.message.includes('Unable to identify the role') ||
        err.message.includes('contact your administrator') ||
        err.message.includes('Export job') ||
        err.message.includes('Database connection error') ||
        err.message.includes('Unsupported report_id') ||
        err.message.includes('more than') ||
        err.message.includes('Please apply at least one filter')
      ) {
        logger.info(`Error processing report: ${reportKey} - user error`, {
          reportKey,
          email,
          error: err.message,
          errorType: 'USER_ERROR',
        });
        throw err; // Re-throw user-friendly error as-is
      }

      // Log unexpected errors
      logger.error(`Error processing report: ${reportKey} - system error`, {
        reportKey,
        email,
        error: err.message || 'Unknown error occurred',
        stack: err.stack || 'Unknown error occurred',
        errorType: 'SYSTEM_ERROR',
      });
      logger.info(`Unexpected error occurred while processing report: ${reportKey}`, {
        reportKey,
        email,
        errorType: 'SYSTEM_ERROR',
        message: 'An unexpected error occurred while generating the report',
      });
      throw new Error(
        `An unexpected error occurred while processing the ${reportKey} report. Please try again later.`
      );
    }

    logger.info('Report execution completed', {
      email,
      reportKey,
      success: !!result,
    });

    return result;
  } catch (error) {
    // If error is already user-friendly, just log and rethrow
    if (
      error.message.includes('not found in the system hierarchy') ||
      error.message.includes('Unable to identify') ||
      error.message.includes('contact your administrator') ||
      error.message.includes('Database connection error') ||
      error.message.includes('Export job') ||
      error.message.includes('Unsupported report_id') ||
      error.message.includes('An unexpected error occurred') ||
      error.message.includes('more than') ||
      error.message.includes('Please apply at least one filter')
    ) {
      logger.info('Error executing report - user/system error', {
        email,
        reportKey,
        error: error.message,
        errorType: 'KNOWN_ERROR',
      });
      throw error;
    }

    // Log unexpected errors
    logger.error('Error executing report - unexpected error', {
      email,
      reportKey,
      error: error.message,
      stack: error.stack,
      errorType: 'UNEXPECTED_ERROR',
    });
    logger.info('Unexpected error occurred while executing report', {
      email,
      reportKey,
      errorType: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred while processing the report request',
    });
    throw new Error(
      'An unexpected error occurred while processing your report request. Please try again later.'
    );
  }
};

/**
 * Get reports for a user role with their default filters, grouped by category
 * @param {string} role - User role (ADMIN, TM, ASM, etc.)
 * @param {string} userEmail - User email for fetching default filters
 * @returns {Promise<Object>} Object with categories array, each containing category info and reports
 */
export const getReports = async (role, userEmail = null) => {
  try {
    // Validate inputs
    if (!role) {
      throw new Error('Role is required');
    }

    // Fetch user group report mappings
    const userGroupReportMapping = await db.UserGroupReportMapping.findAll({
      where: {
        group_name: role,
        is_active: true,
      },
      raw: true,
    });

    if (!userGroupReportMapping || userGroupReportMapping.length === 0) {
      logger.info('No report mappings found for role', {
        role,
      });
      // Fetch filters from site_settings even when no reports are found
      let availableFilters = [];
      let defaultFilters = [];
      let filterOrder = [];
      try {
        const siteSettings = await getSiteSettings([
          'available_filters',
          'default_filters',
          'filter_order',
        ]);
        if (siteSettings.available_filters) {
          try {
            const parsed = JSON.parse(siteSettings.available_filters);
            availableFilters = Array.isArray(parsed) ? parsed : [];
          } catch {
            availableFilters = [];
          }
        }
        if (siteSettings.default_filters) {
          try {
            const parsed = JSON.parse(siteSettings.default_filters);
            defaultFilters = Array.isArray(parsed) ? parsed : [];
          } catch {
            defaultFilters = [];
          }
        }
        if (siteSettings.filter_order) {
          try {
            const parsed = JSON.parse(siteSettings.filter_order);
            filterOrder = Array.isArray(parsed) ? parsed : [];
          } catch {
            filterOrder = [];
          }
        }
      } catch {
        // Continue with empty filters
      }
      const { availableFiltersFinal, defaultFiltersFinal } = await buildMergedFilters(
        availableFilters,
        defaultFilters,
        userEmail,
        filterOrder
      );
      return {
        last_sync_date: null,
        available_filters: availableFiltersFinal,
        default_filters: defaultFiltersFinal,
        categories: [],
      };
    }

    const reportKeys = userGroupReportMapping.map((mapping) => mapping.report_key);

    // Fetch reports
    const reports = await db.ReportMaster.findAll({
      where: {
        key: {
          [Op.in]: reportKeys,
        },
        is_active: true,
      },
      raw: true,
    });

    if (!reports || reports.length === 0) {
      logger.info('No active reports found for role', {
        role,
        reportKeys,
      });
      // Fetch filters from site_settings even when no reports are found
      let availableFilters = [];
      let defaultFilters = [];
      let filterOrder = [];
      try {
        const siteSettings = await getSiteSettings([
          'available_filters',
          'default_filters',
          'filter_order',
        ]);
        if (siteSettings.available_filters) {
          try {
            const parsed = JSON.parse(siteSettings.available_filters);
            availableFilters = Array.isArray(parsed) ? parsed : [];
          } catch {
            availableFilters = [];
          }
        }
        if (siteSettings.default_filters) {
          try {
            const parsed = JSON.parse(siteSettings.default_filters);
            defaultFilters = Array.isArray(parsed) ? parsed : [];
          } catch {
            defaultFilters = [];
          }
        }
        if (siteSettings.filter_order) {
          try {
            const parsed = JSON.parse(siteSettings.filter_order);
            filterOrder = Array.isArray(parsed) ? parsed : [];
          } catch {
            filterOrder = [];
          }
        }
      } catch {
        // Continue with empty filters
      }
      const { availableFiltersFinal, defaultFiltersFinal } = await buildMergedFilters(
        availableFilters,
        defaultFilters,
        userEmail,
        filterOrder
      );
      return {
        last_sync_date: null,
        available_filters: availableFiltersFinal,
        default_filters: defaultFiltersFinal,
        categories: [],
      };
    }

    // Fetch default filters for the user (if email provided)
    let defaultFiltersMap = {};
    if (userEmail) {
      try {
        // Validate email format
        if (typeof userEmail !== 'string' || userEmail.trim() === '') {
          logger.warn('Invalid email provided for default filters', {
            userEmail,
          });
        } else {
          const normalizedEmail = normalizeEmail(userEmail);
          const defaultFilters = await db.DefaultFilters.findAll({
            where: {
              [Op.and]: [
                emailWhere('user_email', normalizedEmail),
                {
                  report_key: {
                    [Op.in]: reportKeys,
                  },
                },
              ],
            },
            attributes: ['report_key', 'filters'],
            raw: true,
          });

          // Validate and create a map of report_key -> filters
          defaultFilters.forEach((df) => {
            // Validate that filters is a valid object
            if (df.filters && typeof df.filters === 'object' && !Array.isArray(df.filters)) {
              defaultFiltersMap[df.report_key] = df.filters;
            } else {
              logger.warn('Invalid default filters format found, skipping', {
                userEmail,
                report_key: df.report_key,
                filtersType: typeof df.filters,
              });
              // Skip invalid filters - they won't be added to the map
            }
          });

          logger.info('Default filters fetched for user', {
            userEmail,
            count: defaultFilters.length,
            validFilters: Object.keys(defaultFiltersMap).length,
          });
        }
      } catch (defaultFilterError) {
        logger.warn('Error fetching default filters, continuing without them', {
          userEmail,
          error: defaultFilterError.message,
          stack: defaultFilterError.stack,
        });
        // Continue without default filters if there's an error
      }
    }

    // Find the latest last_gbq_data_sync_date from all reports
    const syncDates = reports
      .map((report) => report.last_gbq_data_sync_date)
      .filter((date) => date != null)
      .map((date) => new Date(date));

    const lastSyncDate = syncDates.length > 0 ? new Date(Math.max(...syncDates)) : null;

    // Get current date (date only, no time)
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);

    // Fetch available_filters, default_filters, filter_order, and scheduler config from site_settings (top-level)
    let availableFilters = [];
    let defaultFilters = [];
    let filterOrder = [];
    let schedulerSupportedFrequencies = [];
    let schedulerFrequencyConfigs = null;
    try {
      const siteSettings = await getSiteSettings([
        'available_filters',
        'default_filters',
        'filter_order',
        'report_scheduler_supported_frequencies',
        'report_scheduler_frequency_configs',
      ]);

      // Parse available_filters from site_settings (expects array)
      if (siteSettings.available_filters) {
        try {
          const parsed = JSON.parse(siteSettings.available_filters);
          if (Array.isArray(parsed)) {
            availableFilters = parsed;
          } else {
            logger.warn(
              'Invalid available_filters format in site_settings, expected array, using empty array',
              {
                value: siteSettings.available_filters,
                type: typeof parsed,
              }
            );
            availableFilters = [];
          }
        } catch (parseError) {
          logger.warn('Error parsing available_filters from site_settings, using empty array', {
            error: parseError.message,
            value: siteSettings.available_filters,
          });
          availableFilters = [];
        }
      }

      // Parse default_filters from site_settings (expects array)
      if (siteSettings.default_filters) {
        try {
          const parsed = JSON.parse(siteSettings.default_filters);
          if (Array.isArray(parsed)) {
            defaultFilters = parsed;
          } else {
            logger.warn(
              'Invalid default_filters format in site_settings, expected array, using empty array',
              {
                value: siteSettings.default_filters,
                type: typeof parsed,
              }
            );
            defaultFilters = [];
          }
        } catch (parseError) {
          logger.warn('Error parsing default_filters from site_settings, using empty array', {
            error: parseError.message,
            value: siteSettings.default_filters,
          });
          defaultFilters = [];
        }
      }

      // Parse filter_order from site_settings (expects array e.g. ['month','cluster','division','sm','rsm','asm','tm'])
      if (siteSettings.filter_order) {
        try {
          const parsed = JSON.parse(siteSettings.filter_order);
          if (Array.isArray(parsed)) {
            filterOrder = parsed;
          }
        } catch {
          filterOrder = [];
        }
      }

      // Parse scheduler config: supported_frequencies (array) and frequency_configs (object)
      if (siteSettings.report_scheduler_supported_frequencies) {
        try {
          const parsed = JSON.parse(siteSettings.report_scheduler_supported_frequencies);
          if (Array.isArray(parsed)) {
            schedulerSupportedFrequencies = parsed;
          }
        } catch (parseError) {
          logger.warn(
            'Error parsing report_scheduler_supported_frequencies from site_settings, using defaults',
            {
              error: parseError.message,
              value: siteSettings.report_scheduler_supported_frequencies,
            }
          );
          schedulerSupportedFrequencies = [];
        }
      }

      if (siteSettings.report_scheduler_frequency_configs) {
        try {
          const parsed = JSON.parse(siteSettings.report_scheduler_frequency_configs);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            schedulerFrequencyConfigs = parsed;
          } else {
            logger.warn(
              'Invalid report_scheduler_frequency_configs format in site_settings, expected object',
              {
                value: siteSettings.report_scheduler_frequency_configs,
                type: typeof parsed,
              }
            );
            schedulerFrequencyConfigs = null;
          }
        } catch (parseError) {
          logger.warn(
            'Error parsing report_scheduler_frequency_configs from site_settings, using defaults',
            {
              error: parseError.message,
              value: siteSettings.report_scheduler_frequency_configs,
            }
          );
          schedulerFrequencyConfigs = null;
        }
      }

      logger.info('Fetched filters and scheduler config from site_settings', {
        hasAvailableFilters: availableFilters.length > 0,
        hasDefaultFilters: defaultFilters.length > 0,
        hasFilterOrder: filterOrder.length > 0,
        hasSchedulerSupportedFrequencies: schedulerSupportedFrequencies.length > 0,
        hasSchedulerFrequencyConfigs: !!schedulerFrequencyConfigs,
      });
    } catch (siteSettingsError) {
      logger.warn('Error fetching filters from site_settings, continuing without them', {
        error: siteSettingsError.message,
        stack: siteSettingsError.stack,
      });
      // Continue with empty filters if site_settings fetch fails
    }

    // Merge month filters with hierarchy filters (IH, VH, DH, NSM, SM, ASM, RSM, TM, Division, Cluster) from pc_hierarchy, email-wise
    const { availableFiltersFinal, defaultFiltersFinal } = await buildMergedFilters(
      availableFilters,
      defaultFilters,
      userEmail,
      filterOrder
    );

    // Build a map of active schedules per report for this user (if email provided)
    const schedulesByReportKey = new Map();
    if (userEmail && typeof userEmail === 'string' && userEmail.trim() !== '') {
      try {
        const normalizedEmail = normalizeEmail(userEmail);
        const scheduleRows = await db.ReportSchedule.findAll({
          where: {
            user_email: normalizedEmail,
            deleted_at: null,
            is_active: true,
          },
          raw: true,
        });

        for (const row of scheduleRows) {
          const key = row.report_type;
          if (!key) continue;
          const existing = schedulesByReportKey.get(key) || [];
          existing.push(row);
          schedulesByReportKey.set(key, existing);
        }

        logger.info('Fetched report schedules for scheduler metadata', {
          userEmail: normalizedEmail,
          scheduleCount: scheduleRows.length,
        });
      } catch (scheduleError) {
        logger.warn('Error fetching report schedules for scheduler metadata, continuing without', {
          userEmail,
          error: scheduleError.message,
          stack: scheduleError.stack,
        });
      }
    }

    // Transform reports to match required format
    // NOTE: Report-wise filter logic is commented out below - filters are now at top-level from site_settings
    const transformedReports = reports.map((report) => {
      // Calculate is_latest_data_synced
      // Compare report's sync date (date only) with current date
      let isLatestDataSynced = false;
      if (report.last_gbq_data_sync_date) {
        const reportSyncDate = new Date(report.last_gbq_data_sync_date);
        reportSyncDate.setHours(0, 0, 0, 0);
        isLatestDataSynced = reportSyncDate.getTime() === currentDate.getTime();
      }

      const schedulesForReport = schedulesByReportKey.get(report.key) || [];

      const scheduler = buildSchedulerForReport({
        reportKey: report.key,
        schedulesForReport,
        supportedFrequencies: schedulerSupportedFrequencies,
        frequencyConfigs: schedulerFrequencyConfigs,
      });

      const isTopUsedCategory = report.category_key === 'top_used_report';
      // Return report without available_filters and defaultFilters (moved to top-level)
      return {
        report_name: report.title,
        report_key: report.key,
        // available_filters and defaultFilters removed - now at top-level from site_settings
        category_key: report.category_key,
        category_title: report.category_title,
        report_rank: typeof report.report_rank === 'number' ? report.report_rank : null,
        is_latest_data_synced: isLatestDataSynced,
        is_scheduled_enabled: isTopUsedCategory,
        is_excel_enabled: isTopUsedCategory,
        is_summary_enabled: false,
        scheduler,
      };
    });

    /* ===================================================================
       COMMENTED OUT: Report-wise filter logic (kept for potential rollback)
       ===================================================================
    // Transform reports to match required format
    const transformedReports = reports.map((report) => {
      const availableFilters = report.filters || {};
      const rawUserDefaults = defaultFiltersMap[report.key];

      // Ensure defaultFilters is always a plain object
      let defaultFilters =
        rawUserDefaults && typeof rawUserDefaults === 'object' && !Array.isArray(rawUserDefaults)
          ? { ...rawUserDefaults }
          : {};

      // -------------------------------------------------------------------
      // Month default filter logic (standardized for all reports)
      //
      // 1) If user has no defaults OR defaults don't include month:
      //    - If available_filters contain month and include 'current_month',
      //      set defaultFilters.month = [current_month option].
      // 2) If user has month in defaults, keep as-is.
      // -------------------------------------------------------------------
      const availableMonthOptions = Array.isArray(availableFilters.month)
        ? availableFilters.month
        : null;

      if (availableMonthOptions && availableMonthOptions.length > 0) {
        const hasAnyUserDefaults = Object.keys(defaultFilters).length > 0;
        const userMonth = Array.isArray(defaultFilters.month) ? defaultFilters.month : null;
        const hasUserMonth = !!(userMonth && userMonth.length > 0);

        // Only compute and set default month when not already present in defaults
        if (!hasAnyUserDefaults || !hasUserMonth) {
          const currentMonthOption = availableMonthOptions.find(
            (opt) => opt && opt.filter_option_key === 'current_month'
          );

          if (currentMonthOption) {
            defaultFilters = {
              ...defaultFilters,
              month: [currentMonthOption],
            };
          }
        }
      }

      // Calculate is_latest_data_synced
      // Compare report's sync date (date only) with current date
      let isLatestDataSynced = false;
      if (report.last_gbq_data_sync_date) {
        const reportSyncDate = new Date(report.last_gbq_data_sync_date);
        reportSyncDate.setHours(0, 0, 0, 0);
        isLatestDataSynced = reportSyncDate.getTime() === currentDate.getTime();
      }

      // Return available_filters and defaultFilters as separate keys
      return {
        report_name: report.title,
        report_key: report.key,
        available_filters: availableFilters,
        defaultFilters,
        category_key: report.category_key,
        category_title: report.category_title,
        is_latest_data_synced: isLatestDataSynced,
      };
    });
    =================================================================== */

    // Group reports by category
    const categoryMap = new Map();

    transformedReports.forEach((report) => {
      const categoryKey = report.category_key;
      const categoryTitle = report.category_title;

      // Remove category fields from individual report objects
      const reportWithoutCategory = { ...report };
      delete reportWithoutCategory.category_key;
      delete reportWithoutCategory.category_title;
      // Also remove available_filters and defaultFilters if they exist (shouldn't after our changes)
      delete reportWithoutCategory.available_filters;
      delete reportWithoutCategory.defaultFilters;

      if (!categoryMap.has(categoryKey)) {
        categoryMap.set(categoryKey, {
          category_key: categoryKey,
          category_title: categoryTitle,
          category_rank: null,
          reports: [],
        });
      }

      categoryMap.get(categoryKey).reports.push(reportWithoutCategory);
    });

    // Convert map to array of categories
    const categories = Array.from(categoryMap.values());

    // For each category, sort reports by report_rank (asc, nulls last) then by report_name
    categories.forEach((category) => {
      category.reports.sort((a, b) => {
        const ar = typeof a.report_rank === 'number' ? a.report_rank : Number.POSITIVE_INFINITY;
        const br = typeof b.report_rank === 'number' ? b.report_rank : Number.POSITIVE_INFINITY;
        if (ar !== br) return ar - br;
        if (a.report_name < b.report_name) return -1;
        if (a.report_name > b.report_name) return 1;
        return 0;
      });
    });

    // Assign category_rank: top_used_report=1, more_reports=2, others incremental (1,2,3... or 3,4,5... if both fixed exist)
    const TOP_USED_KEY = 'top_used_report';
    const MORE_REPORTS_KEY = 'more_reports';
    categories.forEach((category) => {
      if (category.category_key === TOP_USED_KEY) category.category_rank = 1;
      else if (category.category_key === MORE_REPORTS_KEY) category.category_rank = 2;
    });
    const hasTopUsed = categories.some((c) => c.category_key === TOP_USED_KEY);
    const hasMoreReports = categories.some((c) => c.category_key === MORE_REPORTS_KEY);
    let nextRank = hasTopUsed && hasMoreReports ? 3 : hasTopUsed || hasMoreReports ? 2 : 1;
    const others = categories.filter((c) => c.category_rank == null);
    others.sort((a, b) =>
      a.category_key < b.category_key ? -1 : a.category_key > b.category_key ? 1 : 0
    );
    others.forEach((category) => {
      category.category_rank = nextRank++;
    });

    // Sort categories by category_rank (asc), then by category_key
    categories.sort((a, b) => {
      const ar = a.category_rank ?? Number.POSITIVE_INFINITY;
      const br = b.category_rank ?? Number.POSITIVE_INFINITY;
      if (ar !== br) return ar - br;
      if (a.category_key < b.category_key) return -1;
      if (a.category_key > b.category_key) return 1;
      return 0;
    });

    // Format last_sync_date as date only (YYYY-MM-DD)
    const formattedLastSyncDate = lastSyncDate
      ? dayjs(lastSyncDate).format('DD-MMM-YYYY hh:mm A')
      : null;

    logger.info('Reports fetched and grouped by category successfully', {
      role,
      userEmail: userEmail || 'not provided',
      totalReports: transformedReports.length,
      categoryCount: categories.length,
      reportsWithDefaults: Object.keys(defaultFiltersMap).length,
      lastSyncDate: formattedLastSyncDate,
      hasTopLevelAvailableFilters: availableFiltersFinal.length > 0,
      hasTopLevelDefaultFilters: defaultFiltersFinal.length > 0,
    });

    return {
      last_sync_date: formattedLastSyncDate,
      available_filters: availableFiltersFinal,
      default_filters: defaultFiltersFinal,
      categories,
    };
  } catch (error) {
    logger.error('Error getting reports', {
      role,
      userEmail,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

export const getReportStatus = async (jobId, userEmail) => {
  try {
    logger.info('Getting report status', {
      userEmail,
      jobId,
    });
    let jobRecord = await db.ExportJob.findOne({
      where: {
        job_id: jobId,
        job_type: 'SLOW',
      },
      attributes: [
        'status',
        'payload',
        'file_name',
        'sharepoint_url',
        'updated_at',
        'job_id',
        'report_key',
      ],
      include: {
        model: db.ReportMaster,
        attributes: ['title'],
        as: 'reportMaster',
      },
    });
    jobRecord = jobRecord ? jobRecord.toJSON() : null;

    if (!jobRecord) {
      return { success: false, message: 'No request found with the provided job id' };
    }
    if (jobRecord.payload.email !== userEmail) {
      return {
        success: false,
        message: `No request found which matches the provided job id and email.`,
      };
    }
    return { ...jobRecord, success: true };
  } catch (error) {
    logger.error('Error getting report status', {
      userEmail,
      jobId,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

export const getReportForDownload = async (jobId, userEmail) => {
  try {
    logger.info('Getting report for Download', {
      userEmail,
      jobId,
    });
    let jobRecord = await db.ExportJob.findOne({
      where: {
        [Op.and]: [
          { job_id: jobId },
          { job_type: 'SLOW' },
          Sequelize.where(
            // Cast the 'status' column to TEXT before applying LOWER
            Sequelize.fn('LOWER', Sequelize.cast(Sequelize.col('status'), 'text')),
            'completed'
          ),
        ],
      },
      attributes: [
        'status',
        'payload',
        'file_name',
        'sharepoint_url',
        'updated_at',
        'job_id',
        'report_key',
      ],
      include: {
        model: db.ReportMaster,
        attributes: ['title'],
        as: 'reportMaster',
      },
    });
    jobRecord = jobRecord ? jobRecord.toJSON() : null;

    if (!jobRecord) {
      return {
        success: false,
        message: 'No request found with the provided job id with completed status to download',
      };
    }
    if (jobRecord.payload.email !== userEmail) {
      return {
        success: false,
        message: `No request found which matches the provided job id and email with completed status to download.`,
      };
    }
    return { ...jobRecord, success: true };
  } catch (error) {
    logger.error('Error getting report status', {
      userEmail,
      jobId,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

export const markPendingReportAsNotPending = async (jobId) => {
  try {
    logger.info('Updating pending report status', {
      jobId,
    });
    const [updatedRows] = await db.ExportJob.update(
      { pending_report: false },
      {
        where: { job_id: jobId },
      }
    );
    if (updatedRows === 0) {
      logger.warn('No export job found to update pending report status', {
        jobId,
      });
      return { success: false, message: 'No export job found with the provided job id' };
    }
    logger.info('Pending report status updated successfully', {
      jobId,
    });
    return { success: true };
  } catch (error) {
    logger.error('Error updating pending report status', {
      jobId,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

/**
 * Update pending_report to false for multiple job_ids (bulk).
 * Used when status is InProgress - marks jobs as no longer pending.
 * @param {string[]} jobIds - Array of job_id UUIDs
 * @returns {Promise<{ success: boolean, updatedCount: number, message?: string }>}
 */
export const markPendingReportsAsNotPendingBulk = async (jobIds) => {
  if (!Array.isArray(jobIds) || jobIds.length === 0) {
    return { success: true, updatedCount: 0 };
  }
  const validJobIds = jobIds.filter((id) => id && typeof id === 'string' && id.trim() !== '');
  if (validJobIds.length === 0) {
    return { success: true, updatedCount: 0 };
  }
  try {
    const [updatedRows] = await db.ExportJob.update(
      { pending_report: false },
      {
        where: { job_id: validJobIds },
      }
    );
    logger.info('Bulk updated pending_report to false', {
      jobIds: validJobIds,
      updatedCount: updatedRows,
    });
    return { success: true, updatedCount: updatedRows ?? 0 };
  } catch (error) {
    logger.error('Error bulk updating pending report status', {
      jobIds: validJobIds,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
};

export const getPendingReports = async (email, startDate, endDate, isReportSchedule = false) => {
  try {
    const isAllEmails = !email || email.toLowerCase() === 'all';
    const normalizedEmail = !isAllEmails ? normalizeEmail(email) : null;

    // Parse dates; controller already validated format and expiry window
    const start = new Date(startDate);
    const end = new Date(endDate);

    const whereClause = {
      is_report_schedule: !!isReportSchedule,
      created_at: {
        [Op.between]: [start, end],
      },
    };

    if (isReportSchedule) {
      whereClause.job_type = { [Op.in]: ['SCHEDULED', 'SCHEDULE_CACHE'] };
      whereClause.pending_report = true;
    } else {
      whereClause.job_type = 'SLOW';
      whereClause.pending_report = true;
    }

    whereClause[Op.and] = [
      Sequelize.where(
        // Cast the 'status' column to TEXT before applying LOWER
        Sequelize.fn('LOWER', Sequelize.cast(Sequelize.col('status'), 'text')),
        'completed'
      ),
    ];
    // Filter by email (stored inside payload.email) when not "all"
    if (!isAllEmails && normalizedEmail) {
      whereClause[Op.and] = [
        db.sequelize.where(
          db.sequelize.fn('LOWER', db.sequelize.json('payload.email')),
          normalizedEmail
        ),
      ];
    }

    // Fetch only minimal fields; do not load file path or binary data
    let exportJobs = await db.ExportJob.findAll({
      where: whereClause,
      attributes: [
        'job_id',
        'status',
        'report_key',
        'created_at',
        'payload',
        'updated_at',
        'file_name',
        'sharepoint_url',
        'is_report_schedule',
      ],
      order: [['created_at', 'DESC']],
      include: {
        model: db.ReportMaster,
        attributes: ['title'],
        as: 'reportMaster',
      },
    });
    exportJobs = exportJobs.map((job) => job.toJSON());
    if (!exportJobs || exportJobs.length === 0) {
      logger.info('No pending export jobs found for given criteria', {
        email: isAllEmails ? 'ALL' : normalizedEmail,
        startDate,
        endDate,
        isReportSchedule,
      });
      return [];
    }
    return exportJobs;
  } catch (error) {
    logger.error('Error getting pending reports', {
      error: error.message,
      stack: error.stack,
      email,
      startDate,
      endDate,
      isReportSchedule,
    });
    throw error;
  }
};
