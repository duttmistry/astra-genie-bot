/**
 * Models index file
 * Initializes all models and their associations
 */

import Sequelize from 'sequelize';
import AstraReport from './AstraReport.js';
import config from '../config/database.js';
import 'dotenv/config';
import MvTmAstraReport from './MvTmAstraReport.js';
import SiteSetting from './SiteSettings.js';
import MvAsmAstraReport from './MvAsmAstraReport.js';
import MvRsmAstraReport from './MvRsmAstraReport.js';
import PCHierarchy from './PCHierarchy.js';
import AdminUsers from './AdminUsers.js';
import ExportJob from './ExportJob.js';
import SampleAndPromoReport from './SampleAndPromoReport.js';
import CampaignReportS3 from './CampaignReportS3.js';
import ChemistMastersS3 from './ChemistMastersS3.js';
import HcpMastersS3 from './HcpMastersS3.js';
import SampleAndPromoReportS3 from './SampleAndPromoReportS3.js';
import DailyCallDetailReport from './DailyCallDetailReport.js';
import GbqDailyCallDetailReport from './GbqDailyCallDetailReport.js';
import DailyCallReportGbqSync from './DailyCallReportGbqSync.js';
import CallAndRcpaStatusReport from './CallAndRcpaStatusReport.js';
import { parentPort } from 'worker_threads';
import ReportMaster from './ReportMaster.js';
import VwAstraChrtDivisionKpiMstrData from './VwAstraChrtDivisionKpiMstrData.js';
import UserGroupReportMapping from './UserGroupReportMapping.js';
import AuditLogs from './AuditLogs.js';
import DefaultFilters from './DefaultFilters.js';
import ExecuteReportsRequestLog from './ExecuteReportsRequestLog.js';
import CachedRequest from './CachedRequest.js';
import ArchivedRequest from './ArchivedRequest.js';
import GbqVerticalDivisionMapping from './GbqVerticalDivisionMapping.js';
import ImportDailyCallDetailJobLogsUsingWorker from './ImportDailyCallDetailJobLogsUsingWorker.js';
import GbqToAppDeltaSyncLogs from './GbqToAppDeltaSyncLogs.js';
import GbqDeltaSyncTriggerLogs from './GbqDeltaSyncTriggerLogs.js';
import MvJobsControl from './MvJobsControl.js';
import GbqJobsControl from './GbqJobsControl.js';
import GbqHashkeySyncLogs from './GbqHashkeySyncLogs.js';
import GbqAppS3SyncLogs from './GbqAppS3SyncLogs.js';
import DailyCallDetailReportS3 from './DailyCallDetailReportS3.js';
import CallAndRcpaStatusReportS3 from './CallAndRcpaStatusReportS3.js';
import AstraReportS3 from './AstraReportS3.js';
import RcpaReportS3 from './RcpaReportS3.js';
import ReportSchedule from './ReportSchedule.js';
import ReportScheduleJobLog from './ReportScheduleJobLog.js';

// Get environment variables directly for Sequelize CLI compatibility
const getEnv = (key, defaultValue) => process.env[key] || defaultValue;
const env = getEnv('NODE_ENV', 'development');

// ----------------------
// Detect if running in worker thread
// ----------------------
// In worker threads, parentPort is available and not null
// In main thread, parentPort is null
// We check this to use minimal connection pool for workers
const isWorkerThread = parentPort !== null && parentPort !== undefined;

// ----------------------
// Initialize Sequelize with optimized pool for workers
// ----------------------
const dbConfig = { ...config[env] };

// If running in worker thread, use minimal connection pool (1 connection)
// Workers only need 1 connection since they process one job at a time
// This prevents connection pool exhaustion when multiple workers run
if (isWorkerThread) {
  dbConfig.pool = {
    max: 2, // Only 1 connection per worker thread
    min: 0, // No minimum - create connection on demand
    acquire: 30000, // 30 seconds to acquire connection
    idle: 10000, // Close idle connections after 10 seconds
    evict: 1000, // Check for idle connections every second
  };
}

const sequelize = new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, dbConfig);

// ----------------------
// Admin Users Model
// ----------------------
const AdminUsersModel = AdminUsers(sequelize, Sequelize.DataTypes);

// ----------------------
// Initialize Models
// ----------------------
const AstraReportModel = AstraReport(sequelize, Sequelize.DataTypes);

// ----------------------
// Materialized View Models
// ----------------------
const MvTmAstraReportModel = MvTmAstraReport(sequelize, Sequelize.DataTypes);
const MvAsmAstraReportModel = MvAsmAstraReport(sequelize, Sequelize.DataTypes);
const MvRsmAstraReportModel = MvRsmAstraReport(sequelize, Sequelize.DataTypes);

// ----------------------
// Site Setting Models
// ----------------------
const SiteSettingModel = SiteSetting(sequelize, Sequelize.DataTypes);

// ----------------------
// PC Hierarchy Model
// ----------------------
const PCHierarchyModel = PCHierarchy(sequelize, Sequelize.DataTypes);

// ----------------------
// Export Job Model
// ----------------------
const ExportJobModel = ExportJob(sequelize, Sequelize.DataTypes);

// ----------------------
// GGI VW Sample And Promo Model
// ----------------------
const SampleAndPromoReportModel = SampleAndPromoReport(sequelize, Sequelize.DataTypes);

// ----------------------
// Campaign Report Model
// ----------------------
const CampaignReportS3Model = CampaignReportS3(sequelize, Sequelize.DataTypes);
// Sample And Promo Report S3 Model
// ----------------------
const SampleAndPromoReportS3Model = SampleAndPromoReportS3(sequelize, Sequelize.DataTypes);

// ----------------------
// GGI VW Daily Call Detail Model
// ----------------------
const DailyCallDetailReportModel = DailyCallDetailReport(sequelize, Sequelize.DataTypes);

// ----------------------
// GBQ Daily Call Detail Report (S3 import target) Model
// ----------------------
const GbqDailyCallDetailReportModel = GbqDailyCallDetailReport(sequelize, Sequelize.DataTypes);

// ----------------------
// Daily Call Report GBQ Sync (staging) Model
// ----------------------
const DailyCallReportGbqSyncModel = DailyCallReportGbqSync(sequelize, Sequelize.DataTypes);

// ----------------------
// GGI VW Call And RCPA Status Model
// ----------------------
const CallAndRcpaStatusReportModel = CallAndRcpaStatusReport(sequelize, Sequelize.DataTypes);

// ----------------------
// Division KPI Master View Model
// ----------------------
const VwAstraChrtDivisionKpiMstrDataModel = VwAstraChrtDivisionKpiMstrData(
  sequelize,
  Sequelize.DataTypes
);

// ----------------------
// Report Master Model
// ----------------------
const ReportMasterModel = ReportMaster(sequelize, Sequelize.DataTypes);

// ----------------------
// User Group Report Mapping Model
// ----------------------
const UserGroupReportMappingModel = UserGroupReportMapping(sequelize, Sequelize.DataTypes);

// ----------------------
// Audit Logs Model
// ----------------------
const AuditLogsModel = AuditLogs(sequelize, Sequelize.DataTypes);

// ----------------------
// Default Filters Model
// ----------------------
const DefaultFiltersModel = DefaultFilters(sequelize, Sequelize.DataTypes);

// ----------------------
// Execute Reports Request Log Model
// ----------------------
const ExecuteReportsRequestLogModel = ExecuteReportsRequestLog(sequelize, Sequelize.DataTypes);

// ----------------------
// Chemist Masters S3 Model
// ----------------------
const ChemistMastersS3Model = ChemistMastersS3(sequelize, Sequelize.DataTypes);
const HcpMastersS3Model = HcpMastersS3(sequelize, Sequelize.DataTypes);

// ----------------------
// Request Cache Models
// ----------------------
const CachedRequestModel = CachedRequest(sequelize, Sequelize.DataTypes);
const ArchivedRequestModel = ArchivedRequest(sequelize, Sequelize.DataTypes);
const GbqVerticalDivisionMappingModel = GbqVerticalDivisionMapping(sequelize, Sequelize.DataTypes);
const ImportDailyCallDetailJobLogsUsingWorkerModel = ImportDailyCallDetailJobLogsUsingWorker(
  sequelize,
  Sequelize.DataTypes
);
const GbqToAppDeltaSyncLogsModel = GbqToAppDeltaSyncLogs(sequelize, Sequelize.DataTypes);
const GbqDeltaSyncTriggerLogsModel = GbqDeltaSyncTriggerLogs(sequelize, Sequelize.DataTypes);
const GbqHashkeySyncLogsModel = GbqHashkeySyncLogs(sequelize, Sequelize.DataTypes);
const GbqAppS3SyncLogsModel = GbqAppS3SyncLogs(sequelize, Sequelize.DataTypes);

// ----------------------
// MV Jobs Control Model (cron management per report, like gbq_jobs_control)
// ----------------------
const MvJobsControlModel = MvJobsControl(sequelize, Sequelize.DataTypes);
const GbqJobsControlModel = GbqJobsControl(sequelize, Sequelize.DataTypes);
// S3 Report Models
// ----------------------
const DailyCallDetailReportS3Model = DailyCallDetailReportS3(sequelize, Sequelize.DataTypes);
const CallAndRcpaStatusReportS3Model = CallAndRcpaStatusReportS3(sequelize, Sequelize.DataTypes);
const AstraReportS3Model = AstraReportS3(sequelize, Sequelize.DataTypes);
const RcpaReportS3Model = RcpaReportS3(sequelize, Sequelize.DataTypes);

// ----------------------
// Report Schedule Model
// ----------------------
const ReportScheduleModel = ReportSchedule(sequelize, Sequelize.DataTypes);

// ----------------------
// Report Schedule Job Log Model
// ----------------------
const ReportScheduleJobLogModel = ReportScheduleJobLog(sequelize, Sequelize.DataTypes);

// ----------------------
// Associations (none for views)
// ----------------------

// ----------------------
// Export DB Object
// ----------------------
const db = {
  sequelize,
  Sequelize,
  AdminUsers: AdminUsersModel,
  AstraReport: AstraReportModel,
  MvTmAstraReport: MvTmAstraReportModel,
  MvAsmAstraReport: MvAsmAstraReportModel,
  MvRsmAstraReport: MvRsmAstraReportModel,
  SiteSetting: SiteSettingModel,
  PCHierarchy: PCHierarchyModel,
  ExportJob: ExportJobModel,
  SampleAndPromoReport: SampleAndPromoReportModel,
  CampaignReportS3: CampaignReportS3Model,  
  SampleAndPromoReportS3: SampleAndPromoReportS3Model,
  DailyCallDetailReport: DailyCallDetailReportModel,
  GbqDailyCallDetailReport: GbqDailyCallDetailReportModel,
  DailyCallReportGbqSync: DailyCallReportGbqSyncModel,
  CallAndRcpaStatusReport: CallAndRcpaStatusReportModel,
  VwAstraChrtDivisionKpiMstrData: VwAstraChrtDivisionKpiMstrDataModel,
  ReportMaster: ReportMasterModel,
  UserGroupReportMapping: UserGroupReportMappingModel,
  AuditLogs: AuditLogsModel,
  DefaultFilters: DefaultFiltersModel,
  ExecuteReportsRequestLog: ExecuteReportsRequestLogModel,
  CachedRequest: CachedRequestModel,
  ArchivedRequest: ArchivedRequestModel,
  GbqVerticalDivisionMapping: GbqVerticalDivisionMappingModel,
  ImportDailyCallDetailJobLogsUsingWorker: ImportDailyCallDetailJobLogsUsingWorkerModel,
  GbqToAppDeltaSyncLogs: GbqToAppDeltaSyncLogsModel,
  GbqDeltaSyncTriggerLogs: GbqDeltaSyncTriggerLogsModel,
  MvJobsControl: MvJobsControlModel,
  GbqJobsControl: GbqJobsControlModel,
  GbqHashkeySyncLogs: GbqHashkeySyncLogsModel,
  GbqAppS3SyncLogs: GbqAppS3SyncLogsModel,
  DailyCallDetailReportS3: DailyCallDetailReportS3Model,
  CallAndRcpaStatusReportS3: CallAndRcpaStatusReportS3Model,
  AstraReportS3: AstraReportS3Model,
  RcpaReportS3: RcpaReportS3Model,
  ReportSchedule: ReportScheduleModel,
  ReportScheduleJobLog: ReportScheduleJobLogModel,
  ChemistMastersS3: ChemistMastersS3Model,
  HcpMastersS3: HcpMastersS3Model,
};

// Setup associations
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

export default db;
