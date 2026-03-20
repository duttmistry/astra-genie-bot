/**
 * Unit tests for reports.service.js
 */
import { jest } from '@jest/globals';
import { Op, Sequelize } from 'sequelize';

const MODELS_PATH = '../../../../../src/models/index.js';
const SERVICE_PATH = '../../../../../src/modules/reports/services/reports.service.js';
const SITE_SETTINGS_PATH = '../../../../../src/modules/reports/services/site-settings.service.js';
const ASTRA_REPORT_UTIL_PATH = '../../../../../src/utils/astra-report.util.js';
const HIERARCHY_FILTERS_PATH = '../../../../../src/utils/hierarchy-filters.util.js';
const LOGGER_PATH = '../../../../../src/utils/logger.js';

describe('reports.service', () => {
  let userGroupReportMappingReturn = [];
  let reportMasterReturn = [];
  let UserGroupReportMappingFindAllMock;
  let ReportMasterFindAllMock;
  let DefaultFiltersFindAllMock;
  let ReportScheduleFindAllMock;
  let getSiteSettingsMock;
  let getHierarchyFilterOptionsMock;
  let normalizeEmailMock;
  let emailWhereMock;
  let loggerMock;
  let helperMocks;

  const defaultSiteSettings = {
    available_filters: JSON.stringify([{ filter_key: 'month', filter_label: 'Month' }]),
    default_filters: JSON.stringify([{ filter_key: 'month', filter_option_key: 'current_month' }]),
    filter_order: JSON.stringify(['month']),
    report_scheduler_supported_frequencies: JSON.stringify(['daily', 'weekly', 'monthly']),
    report_scheduler_frequency_configs: JSON.stringify({}),
  };

  const importService = async (overrides = {}) => {
    jest.resetModules();
    // Mocks read these at call time so tests can set them after importService()
    UserGroupReportMappingFindAllMock = jest.fn().mockImplementation(() => Promise.resolve(userGroupReportMappingReturn));
    ReportMasterFindAllMock = jest.fn().mockImplementation(() => Promise.resolve(reportMasterReturn));
    DefaultFiltersFindAllMock = jest.fn().mockResolvedValue([]);
    ReportScheduleFindAllMock = jest.fn().mockResolvedValue([]);
    getSiteSettingsMock = jest.fn().mockResolvedValue(defaultSiteSettings);
    getHierarchyFilterOptionsMock = jest.fn().mockResolvedValue({ _role: 'TM' });
    normalizeEmailMock = jest.fn((e) => (e ? String(e).trim().toLowerCase() : ''));
    emailWhereMock = jest.fn(() => ({}));
    helperMocks = {
      getSampleAndPromoReport: jest.fn().mockResolvedValue({ data: ['sample'] }),
      getChemistMastersReport: jest.fn().mockResolvedValue({ data: ['chemist'] }),
      getDailyCallDetailReport: jest.fn().mockResolvedValue({ data: ['daily'] }),
      getCallAndRcpaStatusReport: jest.fn().mockResolvedValue({ data: ['call_rcpa'] }),
      getRcpaReport: jest.fn().mockResolvedValue({ data: ['rcpa'] }),
      getAstraReport: jest.fn().mockResolvedValue({ data: ['astra'] }),
      getHcpMastersReport: jest.fn().mockResolvedValue({ data: ['hcp'] }),
      getCampaignDetailReport: jest.fn().mockResolvedValue({ data: ['campaign'] }),
    };
    loggerMock = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
    };

    const defaultExportJob = {
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue([1]),
      findAll: jest.fn().mockResolvedValue([]),
    };
    const sequelizeMock = {
      where: jest.fn((...args) => args),
      fn: jest.fn((name) => ({ fn: name })),
      json: jest.fn((path) => ({ json: path })),
      col: jest.fn((name) => ({ col: name })),
      cast: jest.fn((col, type) => ({ cast: type })),
    };
    jest.unstable_mockModule(MODELS_PATH, () => ({
      default: {
        UserGroupReportMapping: { findAll: UserGroupReportMappingFindAllMock },
        ReportMaster: { findAll: ReportMasterFindAllMock },
        DefaultFilters: { findAll: DefaultFiltersFindAllMock },
        ReportSchedule: { findAll: ReportScheduleFindAllMock },
        ExportJob: overrides.ExportJob ?? defaultExportJob,
        Op,
        Sequelize,
        sequelize: overrides.sequelize ?? sequelizeMock,
      },
    }));

    jest.unstable_mockModule(LOGGER_PATH, () => ({
      default: loggerMock,
    }));

    jest.unstable_mockModule(SITE_SETTINGS_PATH, () => ({
      getSiteSettings: getSiteSettingsMock,
    }));

    jest.unstable_mockModule(ASTRA_REPORT_UTIL_PATH, () => ({
      normalizeEmail: normalizeEmailMock,
      emailWhere: emailWhereMock,
    }));

    jest.unstable_mockModule(HIERARCHY_FILTERS_PATH, () => ({
      getHierarchyFilterOptions: getHierarchyFilterOptionsMock,
    }));

    // Mock report helpers so executeReport doesn't hit real implementations
    jest.unstable_mockModule('../../../../../src/modules/reports/helper/index.js', () => helperMocks);

    return import(SERVICE_PATH);
  };

  describe('getReports', () => {
    test('throws when role is missing', async () => {
      const service = await importService();
      await expect(service.getReports(null)).rejects.toThrow('Role is required');
      await expect(service.getReports('')).rejects.toThrow('Role is required');
    });

    test('returns empty categories when no user group report mapping', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [];
      const result = await service.getReports('ADMIN', 'user@test.com');
      expect(result).toMatchObject({
        last_sync_date: null,
        categories: [],
      });
      expect(result.available_filters).toBeDefined();
      expect(result.default_filters).toBeDefined();
    });

    test('returns empty categories when no active reports found', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'ADMIN', report_key: 'astra_report', is_active: true },
      ];
      reportMasterReturn = [];
      const result = await service.getReports('ADMIN');
      expect(result.categories).toEqual([]);
    });

    test('sets is_scheduled_enabled and is_excel_enabled to true when category_key is top_used_report', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'ADMIN', report_key: 'r1', is_active: true },
      ];
      reportMasterReturn = [
        {
          key: 'r1',
          title: 'Report One',
          category_key: 'top_used_report',
          category_title: 'Top Used',
          report_rank: 1,
          last_gbq_data_sync_date: null,
        },
      ];
      const result = await service.getReports('ADMIN', 'user@test.com');
      expect(result.categories).toBeDefined();
      expect(result.categories.length).toBeGreaterThanOrEqual(1);
      const allReports = result.categories.flatMap((c) => c.reports || []);
      const topUsedReport = allReports.find((r) => r.report_key === 'r1');
      expect(topUsedReport).toBeDefined();
      expect(topUsedReport.is_scheduled_enabled).toBe(true);
      expect(topUsedReport.is_excel_enabled).toBe(true);
    });

    test('sets is_scheduled_enabled and is_excel_enabled to false when category_key is not top_used_report', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'ADMIN', report_key: 'r2', is_active: true },
      ];
      reportMasterReturn = [
        {
          key: 'r2',
          title: 'Report Two',
          category_key: 'more_reports',
          category_title: 'More Reports',
          report_rank: 1,
          last_gbq_data_sync_date: null,
        },
      ];
      const result = await service.getReports('ADMIN', 'user@test.com');
      expect(result.categories.length).toBeGreaterThanOrEqual(1);
      const allReports = result.categories.flatMap((c) => c.reports || []);
      const otherReport = allReports.find((r) => r.report_key === 'r2');
      expect(otherReport).toBeDefined();
      expect(otherReport.is_scheduled_enabled).toBe(false);
      expect(otherReport.is_excel_enabled).toBe(false);
    });

    test('returns mixed reports with correct flags per category', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'ADMIN', report_key: 'r_top', is_active: true },
        { group_name: 'ADMIN', report_key: 'r_other', is_active: true },
      ];
      reportMasterReturn = [
        {
          key: 'r_top',
          title: 'Top Report',
          category_key: 'top_used_report',
          category_title: 'Top Used',
          report_rank: 1,
          last_gbq_data_sync_date: null,
        },
        {
          key: 'r_other',
          title: 'Other Report',
          category_key: 'other_category',
          category_title: 'Other',
          report_rank: 2,
          last_gbq_data_sync_date: null,
        },
      ];
      const result = await service.getReports('ADMIN', 'user@test.com');
      expect(result.categories.length).toBeGreaterThanOrEqual(1);
      const allReports = result.categories.flatMap((c) => c.reports || []);
      const topReport = allReports.find((r) => r.report_key === 'r_top');
      const otherReport = allReports.find((r) => r.report_key === 'r_other');
      expect(topReport).toBeDefined();
      expect(otherReport).toBeDefined();
      expect(topReport.is_scheduled_enabled).toBe(true);
      expect(topReport.is_excel_enabled).toBe(true);
      expect(otherReport.is_scheduled_enabled).toBe(false);
      expect(otherReport.is_excel_enabled).toBe(false);
    });

    test('returns report shape with report_name, report_key, scheduler', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'TM', report_key: 'astra_report', is_active: true },
      ];
      reportMasterReturn = [
        {
          key: 'astra_report',
          title: 'Astra Report',
          category_key: 'top_used_report',
          category_title: 'Top Used',
          report_rank: 1,
          last_gbq_data_sync_date: null,
        },
      ];
      const result = await service.getReports('TM', 'u@test.com');
      expect(result.categories.length).toBeGreaterThanOrEqual(1);
      const reports = result.categories.flatMap((c) => c.reports || []);
      expect(reports.length).toBeGreaterThanOrEqual(1);
      const r = reports.find((x) => x.report_key === 'astra_report') || reports[0];
      expect(r).toMatchObject({
        report_name: 'Astra Report',
        report_key: 'astra_report',
        is_summary_enabled: false,
      });
      expect(r.scheduler).toBeDefined();
      expect(r.scheduler).toHaveProperty('supported_frequencies');
      expect(r.scheduler).toHaveProperty('frequency_configs');
    });
  });

  describe('executeReport', () => {
    test('throws when reportKey is missing', async () => {
      const service = await importService();
      await expect(
        service.executeReport({ email: 'u@test.com', filters: {} })
      ).rejects.toThrow(/reportKey is required|unexpected error occurred/i);
    });

    test('throws when email is missing', async () => {
      const service = await importService();
      await expect(
        service.executeReport({ reportKey: 'astra_report', filters: {} })
      ).rejects.toThrow(/email is required|unexpected error occurred/i);
    });

    test('throws for unsupported report key', async () => {
      const service = await importService();
      await expect(
        service.executeReport({
          email: 'u@test.com',
          reportKey: 'unknown_report',
          filters: {},
        })
      ).rejects.toThrow(/Unsupported report_id|not supported/);
    });

    test('returns result when reportKey is astra_report', async () => {
      const service = await importService();
      const result = await service.executeReport({
        email: 'u@test.com',
        reportKey: 'astra_report',
        filters: { month: 'current_month' },
        context: {},
      });
      expect(result).toBeDefined();
      expect(result).toHaveProperty('data');
    });

    test('routes all supported report keys to the correct helper', async () => {
      const service = await importService();

      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'sample_and_promo' })
      ).resolves.toEqual({ data: ['sample'] });
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'chemist_masters' })
      ).resolves.toEqual({ data: ['chemist'] });
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'daily_call_report' })
      ).resolves.toEqual({ data: ['daily'] });
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'call_and_rcpa_report' })
      ).resolves.toEqual({ data: ['call_rcpa'] });
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'hcp_masters' })
      ).resolves.toEqual({ data: ['hcp'] });
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'campaign_detail' })
      ).resolves.toEqual({ data: ['campaign'] });
      await expect(service.executeReport({ email: 'u@test.com', reportKey: 'rcpa' })).resolves.toEqual({
        data: ['rcpa'],
      });
    });

    test('rethrows known helper errors and wraps unknown helper errors', async () => {
      const service = await importService();
      helperMocks.getAstraReport.mockRejectedValueOnce(
        new Error('Please apply at least one filter')
      );
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'astra_report' })
      ).rejects.toThrow('Please apply at least one filter');

      helperMocks.getSampleAndPromoReport.mockRejectedValueOnce(new Error('boom'));
      await expect(
        service.executeReport({ email: 'u@test.com', reportKey: 'sample_and_promo' })
      ).rejects.toThrow(
        'An unexpected error occurred while processing the sample_and_promo report. Please try again later.'
      );
    });
  });

  describe('getReportStatus', () => {
    test('returns success: false when no job found', async () => {
      const ExportJobFindOneMock = jest.fn().mockResolvedValue(null);
      const service = await importService({
        ExportJob: { findOne: ExportJobFindOneMock, update: jest.fn(), findAll: jest.fn() },
      });
      const result = await service.getReportStatus('job-123', 'user@test.com');
      expect(result).toEqual({
        success: false,
        message: 'No request found with the provided job id',
      });
    });

    test('returns success: false when email does not match', async () => {
      const ExportJobFindOneMock = jest.fn().mockResolvedValue({
        toJSON: () => ({
          job_id: 'job-123',
          status: 'completed',
          payload: { email: 'other@test.com' },
        }),
      });
      const service = await importService({
        ExportJob: { findOne: ExportJobFindOneMock, update: jest.fn(), findAll: jest.fn() },
      });
      const result = await service.getReportStatus('job-123', 'user@test.com');
      expect(result.success).toBe(false);
      expect(result.message).toContain('job id and email');
    });

    test('returns success payload when job matches email and throws on query error', async () => {
      const ExportJobFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          toJSON: () => ({
            job_id: 'job-123',
            status: 'completed',
            payload: { email: 'user@test.com' },
          }),
        })
        .mockRejectedValueOnce(new Error('status failed'));
      const service = await importService({
        ExportJob: { findOne: ExportJobFindOneMock, update: jest.fn(), findAll: jest.fn() },
      });

      await expect(service.getReportStatus('job-123', 'user@test.com')).resolves.toEqual(
        expect.objectContaining({ success: true, job_id: 'job-123' })
      );
      await expect(service.getReportStatus('job-456', 'user@test.com')).rejects.toThrow(
        'status failed'
      );
    });
  });

  describe('getReportForDownload', () => {
    test('returns success: false when no completed job found', async () => {
      const ExportJobFindOneMock = jest.fn().mockResolvedValue(null);
      const service = await importService({
        ExportJob: { findOne: ExportJobFindOneMock, update: jest.fn(), findAll: jest.fn() },
      });
      const result = await service.getReportForDownload('job-123', 'user@test.com');
      expect(result.success).toBe(false);
      expect(result.message).toContain('completed status');
    });

    test('returns success payload when completed job matches email and false for mismatched email', async () => {
      const ExportJobFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          toJSON: () => ({
            job_id: 'job-123',
            status: 'completed',
            payload: { email: 'user@test.com' },
          }),
        })
        .mockResolvedValueOnce({
          toJSON: () => ({
            job_id: 'job-123',
            status: 'completed',
            payload: { email: 'other@test.com' },
          }),
        });
      const service = await importService({
        ExportJob: { findOne: ExportJobFindOneMock, update: jest.fn(), findAll: jest.fn() },
      });

      await expect(service.getReportForDownload('job-123', 'user@test.com')).resolves.toEqual(
        expect.objectContaining({ success: true, job_id: 'job-123' })
      );
      await expect(service.getReportForDownload('job-123', 'user@test.com')).resolves.toEqual({
        success: false,
        message:
          'No request found which matches the provided job id and email with completed status to download.',
      });
    });
  });

  describe('markPendingReportAsNotPending', () => {
    test('returns success: false when no rows updated', async () => {
      const ExportJobUpdateMock = jest.fn().mockResolvedValue([0]);
      const service = await importService({
        ExportJob: { findOne: jest.fn(), update: ExportJobUpdateMock, findAll: jest.fn() },
      });
      const result = await service.markPendingReportAsNotPending('job-123');
      expect(result).toEqual({ success: false, message: 'No export job found with the provided job id' });
    });

    test('returns success: true when update succeeds', async () => {
      const ExportJobUpdateMock = jest.fn().mockResolvedValue([1]);
      const service = await importService({
        ExportJob: { findOne: jest.fn(), update: ExportJobUpdateMock, findAll: jest.fn() },
      });
      const result = await service.markPendingReportAsNotPending('job-123');
      expect(result).toEqual({ success: true });
    });

    test('throws when update fails', async () => {
      const ExportJobUpdateMock = jest.fn().mockRejectedValue(new Error('update failed'));
      const service = await importService({
        ExportJob: { findOne: jest.fn(), update: ExportJobUpdateMock, findAll: jest.fn() },
      });
      await expect(service.markPendingReportAsNotPending('job-123')).rejects.toThrow(
        'update failed'
      );
    });
  });

  describe('markPendingReportsAsNotPendingBulk', () => {
    test('returns updatedCount 0 when jobIds is empty', async () => {
      const service = await importService();
      const result = await service.markPendingReportsAsNotPendingBulk([]);
      expect(result).toEqual({ success: true, updatedCount: 0 });
    });

    test('returns updatedCount 0 when jobIds is not an array', async () => {
      const service = await importService();
      const result = await service.markPendingReportsAsNotPendingBulk(null);
      expect(result).toEqual({ success: true, updatedCount: 0 });
    });

    test('filters blank ids, returns updated count, and throws on update error', async () => {
      const ExportJobUpdateMock = jest
        .fn()
        .mockResolvedValueOnce([2])
        .mockRejectedValueOnce(new Error('bulk failed'));
      const service = await importService({
        ExportJob: { findOne: jest.fn(), update: ExportJobUpdateMock, findAll: jest.fn() },
      });

      await expect(
        service.markPendingReportsAsNotPendingBulk(['a', ' ', '', 'b'])
      ).resolves.toEqual({ success: true, updatedCount: 2 });
      await expect(service.markPendingReportsAsNotPendingBulk(['a'])).rejects.toThrow(
        'bulk failed'
      );
    });
  });

  describe('getPendingReports', () => {
    test('returns empty array when no pending jobs', async () => {
      const ExportJobFindAllMock = jest.fn().mockResolvedValue([]);
      const service = await importService({
        ExportJob: {
          findOne: jest.fn(),
          update: jest.fn(),
          findAll: ExportJobFindAllMock,
        },
      });
      const result = await service.getPendingReports(
        'user@test.com',
        '2025-01-01',
        '2025-01-31',
        false
      );
      expect(result).toEqual([]);
    });

    test('returns mapped jobs for specific email and scheduled jobs, and throws on query error', async () => {
      const ExportJobFindAllMock = jest
        .fn()
        .mockResolvedValueOnce([
          { toJSON: () => ({ job_id: '1', payload: { email: 'user@test.com' } }) },
        ])
        .mockResolvedValueOnce([
          { toJSON: () => ({ job_id: '2', payload: { email: 'user@test.com' } }) },
        ])
        .mockRejectedValueOnce(new Error('pending failed'));
      const service = await importService({
        ExportJob: {
          findOne: jest.fn(),
          update: jest.fn(),
          findAll: ExportJobFindAllMock,
        },
      });

      await expect(
        service.getPendingReports('user@test.com', '2025-01-01', '2025-01-31', false)
      ).resolves.toEqual([{ job_id: '1', payload: { email: 'user@test.com' } }]);
      await expect(
        service.getPendingReports('all', '2025-01-01', '2025-01-31', true)
      ).resolves.toEqual([{ job_id: '2', payload: { email: 'user@test.com' } }]);
      await expect(
        service.getPendingReports('user@test.com', '2025-01-01', '2025-01-31', false)
      ).rejects.toThrow('pending failed');
    });
  });

  describe('getReports additional branches', () => {
    test('parses hierarchy filters, schedules, and scheduler config for grouped reports', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [
        { group_name: 'ADMIN', report_key: 'r1', is_active: true },
        { group_name: 'ADMIN', report_key: 'r2', is_active: true },
      ];
      reportMasterReturn = [
        {
          key: 'r1',
          title: 'Report A',
          category_key: 'top_used_report',
          category_title: 'Top',
          report_rank: 2,
          last_gbq_data_sync_date: new Date().toISOString(),
        },
        {
          key: 'r2',
          title: 'Report B',
          category_key: 'alpha',
          category_title: 'Alpha',
          report_rank: null,
          last_gbq_data_sync_date: null,
        },
      ];
      DefaultFiltersFindAllMock.mockResolvedValueOnce([
        { report_key: 'r1', filters: { month: ['current_month'] } },
        { report_key: 'r2', filters: 'invalid' },
      ]);
      getHierarchyFilterOptionsMock.mockResolvedValueOnce({
        _role: 'ADMIN',
        division: ['D1', 'D2', 'D3'],
        cluster: ['C1'],
        vh: ['VH1'],
        dh: ['DH1'],
        nsm: ['N1'],
        sm: ['S1'],
        rsm: ['R1'],
        asm: ['A1'],
        tm: ['T1'],
      });
      ReportScheduleFindAllMock.mockResolvedValueOnce([
        {
          report_type: 'r1',
          frequency: 'WEEKLY',
          day_of_week: 'monday,wednesday',
          delivery_type: 'summary,entire_excel_report',
        },
        {
          report_type: 'r1',
          frequency: 'MONTHLY',
          day_of_month: 'first_working_day',
          delivery_type: 'summary',
        },
      ]);
      getSiteSettingsMock.mockResolvedValueOnce({
        ...defaultSiteSettings,
        report_scheduler_frequency_configs: JSON.stringify({
          weekly: {
            frequency: 'weekly',
            is_scheduled: false,
            has_options: true,
            is_category_select: false,
            is_multi_select: true,
            options: [
              { option_key: 'monday', option_name: 'Monday', is_selected: false },
              { option_key: 'wednesday', option_name: 'Wednesday', is_selected: false },
            ],
          },
          monthly: {
            frequency: 'monthly',
            is_scheduled: false,
            has_options: true,
            is_category_select: true,
            is_multi_select: true,
            options: [
              { option_key: 'first_working_day', option_name: 'First Working Day', is_selected: false },
            ],
          },
        }),
      });

      const result = await service.getReports('ADMIN', 'User@Test.com');

      expect(result.categories[0].category_key).toBe('top_used_report');
      expect(result.available_filters.map((f) => f.filter_key)).toEqual(
        expect.arrayContaining(['month', 'vh', 'dh', 'nsm', 'sm', 'rsm', 'asm', 'tm', 'division', 'cluster'])
      );
      const report = result.categories.flatMap((c) => c.reports).find((r) => r.report_key === 'r1');
      expect(report.scheduler.is_scheduled).toBe(true);
      expect(report.scheduler.schedule_delivery.supported_delivery_types.every((d) => d.is_selected)).toBe(
        true
      );
    });

    test('handles invalid site settings and schedule/default filter fetch failures gracefully', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [{ group_name: 'TM', report_key: 'r1', is_active: true }];
      reportMasterReturn = [
        {
          key: 'r1',
          title: 'Report A',
          category_key: 'more_reports',
          category_title: 'More',
          report_rank: 1,
          last_gbq_data_sync_date: null,
        },
      ];
      DefaultFiltersFindAllMock.mockRejectedValueOnce(new Error('defaults failed'));
      getHierarchyFilterOptionsMock.mockRejectedValueOnce(new Error('hierarchy failed'));
      ReportScheduleFindAllMock.mockRejectedValueOnce(new Error('schedule failed'));
      getSiteSettingsMock.mockResolvedValueOnce({
        available_filters: '{}',
        default_filters: '{}',
        filter_order: 'not-json',
        report_scheduler_supported_frequencies: 'not-json',
        report_scheduler_frequency_configs: '[]',
      });

      const result = await service.getReports('TM', 'u@test.com');

      expect(result.categories).toHaveLength(1);
      expect(loggerMock.warn).toHaveBeenCalled();
    });

    test('throws when getReports query layer fails', async () => {
      const service = await importService();
      userGroupReportMappingReturn = [{ group_name: 'TM', report_key: 'r1', is_active: true }];
      ReportMasterFindAllMock.mockRejectedValueOnce(new Error('report fetch failed'));

      await expect(service.getReports('TM', 'u@test.com')).rejects.toThrow('report fetch failed');
    });
  });
});
