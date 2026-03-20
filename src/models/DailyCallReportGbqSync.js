'use strict';

import { Model } from 'sequelize';

export default (sequelize, DataTypes) => {
  class DailyCallReportGbqSync extends Model {
    static associate() {
      // no associations for now
    }
  }

  DailyCallReportGbqSync.init(
    {
      EMPLOYEE_CD: DataTypes.BIGINT,
      EMPLOYEE_NAME: DataTypes.STRING(255),
      EMPLOYEE_NAME_DESC: DataTypes.STRING(255),
      EMP_POSITION_CODE: DataTypes.BIGINT,
      EMP_POSITION: DataTypes.STRING(255),
      EMP_HQ_ID: DataTypes.BIGINT,
      DIVISION_CODE: DataTypes.BIGINT,
      EMP_DIVISION: DataTypes.STRING(255),
      div_code: DataTypes.BIGINT,
      ASM_EMP_CODE: DataTypes.BIGINT,
      ASM_EMP_NAME: DataTypes.STRING(255),
      ASM_EMP_NAME_1: DataTypes.STRING(255),
      ASM_ALIGNMENT_ID: DataTypes.STRING(255),
      ASM_ALIGNMENT_NAME: DataTypes.STRING(255),
      RSM_EMP_CODE: DataTypes.BIGINT,
      RSM_EMP_NAME: DataTypes.STRING(255),
      RSM_EMP_NAME_1: DataTypes.STRING(255),
      RSM_ALIGNMENT_ID: DataTypes.STRING(255),
      RSM_ALIGNMENT_NAME: DataTypes.STRING(255),
      SM_EMP_CODE: DataTypes.BIGINT,
      SM_EMP_NAME: DataTypes.STRING(255),
      SM_EMP_NAME_1: DataTypes.STRING(255),
      SM_ALIGNMENT_ID: DataTypes.STRING(255),
      SM_ALIGNMENT_NAME: DataTypes.STRING(255),
      NSM_ALIGNMENT_ID: DataTypes.STRING(255),
      DH_ALIGNMENT_ID: DataTypes.STRING(255),
      VH_ALIGNMENT_ID: DataTypes.STRING(255),

      TIME_KEY: DataTypes.TEXT,
      TIME_KEY_DESC: DataTypes.STRING(255),
      TIME_id: DataTypes.TEXT,
      TIME_DESC: DataTypes.STRING(255),

      EMP_HQ_NAME: DataTypes.STRING(255),
      DRL_CUSTOMER_OCE_ID: DataTypes.BIGINT,
      CEGEDIM_CUSTOMER_ID: DataTypes.DOUBLE,
      DOCTOR_NAME: DataTypes.STRING(255),
      DOCTOR_NAME_DESC: DataTypes.STRING(255),
      SPECIALITY_DESC: DataTypes.STRING(255),
      CLASSIFICATION_TYPE: DataTypes.STRING(255),
      DOCTOR_SEGMENT: DataTypes.STRING(255),
      DOCTOR_TAGGING: DataTypes.TEXT,
      CUSTOMER_TYPE: DataTypes.STRING(255),
      DOCTOR_CATEGORY: DataTypes.STRING(255),

      CALL_SUBMIT_DATE: DataTypes.TEXT,
      EVENT_DATE: DataTypes.TEXT,

      CALL_EVENT_TIME: DataTypes.STRING(255),
      CALL_EVENT_TIME_CATEGORY: DataTypes.STRING(255),
      CALL_EVENT_TIME_CATEGORY_DESC: DataTypes.STRING(255),
      CALL_EVENT_TIME_SLOT: DataTypes.STRING(255),
      CEGEDIM_EVENT_ID: DataTypes.BIGINT,
      SOURCE: DataTypes.STRING(255),
      JCC_FLG: DataTypes.STRING(255),
      JCC_NAME_ASM: DataTypes.STRING(255),
      JCC_NAME_RSM: DataTypes.STRING(255),
      JCC_NAME_SM: DataTypes.STRING(255),
      JCC_NAME_NSM: DataTypes.STRING(255),
      JCC_NAME_DH: DataTypes.STRING(255),
      JCC_NAME_VH: DataTypes.STRING(255),

      TIME_id_1: DataTypes.TEXT,
      TIME_DESC_1: DataTypes.STRING(255),

      E_DETAIL_FLG: DataTypes.STRING(255),
      E_DETAIL_FLG_desc: DataTypes.STRING(255),
      SUPER_CORE_PLUS_FLAG: DataTypes.STRING(255),
      SUPER_CORE_FLAG: DataTypes.STRING(255),
      DIGICX_FLAG: DataTypes.STRING(255),
      MEDVOL_FLAG: DataTypes.STRING(255),
      PV_ADDITION_FLAG: DataTypes.STRING(255),
      PV_FREQUENCY_FLAG: DataTypes.STRING(255),
      DIV_SUPER_CORE_FLAG: DataTypes.STRING(255),
      DIV_SUPER_CORE_STAR_FLAG: DataTypes.STRING(255),
      DSC_REGAIN_FLAG: DataTypes.STRING(255),
      SOG_FLAG: DataTypes.STRING(255),
      SOG_HVI_FLAG: DataTypes.STRING(255),
      READY_KARE_FLAG: DataTypes.STRING(255),
      ASM_FOCUSED_FLAG: DataTypes.STRING(255),
      RSM_FOCUSED_FLAG: DataTypes.STRING(255),
      ASM_TOP_50_FLAG: DataTypes.STRING(255),
      RSM_TOP_50_FLAG: DataTypes.STRING(255),
      TM_TOP_30_FLAG: DataTypes.STRING(255),
      CRM_DOC_FLAG: DataTypes.STRING(255),
      ASM_TOP_N_FLAG: DataTypes.STRING(255),
      POB_VALUE: DataTypes.DOUBLE,
      POB_UNITS: DataTypes.DOUBLE,
      POB_ORDERS: DataTypes.BIGINT,

      created_at: DataTypes.DATE,
      updated_at: DataTypes.DATE,
      '2026-01-19 10:48:02.578001+00': DataTypes.STRING(50),
      '2026-01-19 10:48:02.581682+00': DataTypes.STRING(50),
      AOP_FLAG: DataTypes.STRING(255),
    },
    {
      sequelize,
      modelName: 'DailyCallReportGbqSync',
      tableName: 'daily_call_report_gbq_sync',
      schema: 'gg_india_sfe',
      underscored: false,
      timestamps: false,
      freezeTableName: true,
    }
  );

  // Table has no primary key / id column; prevent Sequelize from expecting one
  DailyCallReportGbqSync.removeAttribute('id');

  return DailyCallReportGbqSync;
};