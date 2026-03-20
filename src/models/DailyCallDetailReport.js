'use strict';

import { Model } from 'sequelize';
import { COMMON_FLAG_FIELDS, COMMON_AUDIT_FIELDS } from './report-common-fields.js';

export default (sequelize, DataTypes) => {
  class DailyCallDetailReport extends Model {
    static associate(_models) {
      // No associations for now
    }
  }

  const flagFields = Object.fromEntries(
    Object.entries(COMMON_FLAG_FIELDS).map(([key, cfg]) => [
      key,
      { type: cfg.type(DataTypes), allowNull: cfg.allowNull },
    ])
  );

  const auditFields = Object.fromEntries(
    Object.entries(COMMON_AUDIT_FIELDS).map(([key, cfg]) => [
      key,
      {
        type: cfg.type(DataTypes),
        allowNull: cfg.allowNull,
        defaultValue: cfg.defaultValue(DataTypes),
      },
    ])
  );

  DailyCallDetailReport.init(
    {
      EMPLOYEE_CD: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      EMPLOYEE_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      EMPLOYEE_NAME_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      EMP_POSITION_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      EMP_POSITION: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      EMP_HQ_ID: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      DIVISION_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      EMP_DIVISION: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      div_code: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      ASM_EMP_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      ASM_EMP_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_EMP_NAME_1: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_ALIGNMENT_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_EMP_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      RSM_EMP_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_EMP_NAME_1: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_ALIGNMENT_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SM_EMP_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      SM_EMP_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SM_EMP_NAME_1: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SM_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SM_ALIGNMENT_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      NSM_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DH_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      VH_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      TIME_KEY: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      TIME_KEY_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      TIME_id: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      TIME_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      EMP_HQ_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DRL_CUSTOMER_OCE_ID: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      CEGEDIM_CUSTOMER_ID: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      DOCTOR_NAME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOCTOR_NAME_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SPECIALITY_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CLASSIFICATION_TYPE: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOCTOR_SEGMENT: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOCTOR_TAGGING: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      CUSTOMER_TYPE: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOCTOR_CATEGORY: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CALL_SUBMIT_DATE: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      EVENT_DATE: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      CALL_EVENT_TIME: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CALL_EVENT_TIME_CATEGORY: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CALL_EVENT_TIME_CATEGORY_DESC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CALL_EVENT_TIME_SLOT: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CEGEDIM_EVENT_ID: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      SOURCE: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_FLG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_ASM: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_RSM: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_SM: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_NSM: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_DH: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      JCC_NAME_VH: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      TIME_id_1: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      TIME_DESC_1: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      E_DETAIL_FLG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      E_DETAIL_FLG_desc: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SUPER_CORE_PLUS_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SUPER_CORE_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DIGICX_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      MEDVOL_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      PV_ADDITION_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      PV_FREQUENCY_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DIV_SUPER_CORE_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DIV_SUPER_CORE_STAR_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DSC_REGAIN_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SOG_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SOG_HVI_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      READY_KARE_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_FOCUSED_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_FOCUSED_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_TOP_50_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_TOP_50_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      TM_TOP_30_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CRM_DOC_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      POB_VALUE: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      POB_UNITS: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      POB_ORDERS: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      ROW_FP: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      ...flagFields,
      ...auditFields,
    },
    {
      sequelize,
      modelName: 'DailyCallDetailReport',
      tableName: 'daily_call_detail_report',
      schema: 'gg_india_sfe',
      primaryKey: false,
      hasPrimaryKeys: false,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      freezeTableName: true,
      underscored: false,
      paranoid: false,
    }
  );

  DailyCallDetailReport.removeAttribute('id');

  return DailyCallDetailReport;
};
