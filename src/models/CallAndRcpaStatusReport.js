 'use strict';

 import { Model } from 'sequelize';
 import { COMMON_FLAG_FIELDS, COMMON_AUDIT_FIELDS } from './report-common-fields.js';

 export default (sequelize, DataTypes) => {
   class CallAndRcpaStatusReport extends Model {
     static associate(models) {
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

   CallAndRcpaStatusReport.init(
     {
      TIME_KEY: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      EMP_POSITION_CD: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      EMP_POSITION: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      EMPLOYEE_CD: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      EMPLOYEE_NAME: {
        type: DataTypes.STRING(255),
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
      EMP_HQ_NAME: {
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
      ASM_EMP_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      ASM_EMP_NAME: {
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
      SM_EMP_CODE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      SM_EMP_NAME: {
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
      RSM_ALIGNMENT_ID: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_ALIGNMENT_NAME: {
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
      CLASSIFICATION_TYPE: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SPECIALITY_CODE: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      GSPED_DOC_RCPAED: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      GSP_DOC_RCPAED_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RCPA_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RCPA_FLAG_MTH: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      LATEST_RCPA_DATE: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      MTH_BRAND_RCPAED: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      QTR_BRAND_RCPAED: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_JCC_QTR: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_JCC_QTR: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      SM_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      NSM_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DH_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      VH_JCC: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      RSM_FOCUSED_DOCTOR: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ASM_FOCUSED_DOCTOR: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CRM_DOC_FLAG: {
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
      DIV_SUPER_CORE_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOC_TAGGING: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      DOC_TAGGING_FLAG: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      CIS_SCORE: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      PHYSICAL_VISIT_MADE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      DIGITAL_VISIT_MADE: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      NUMBER_OF_QUICKBYTES: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      NUMBER_RCPAED: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      DRL_RCPA: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      COMP_BRAND_COUNT: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      COMP_RCPA: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      MRK_POTENTIAL: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      DRL_TARGET: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      POB_QUANTITY: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      POB_ORDER_VALUE: {
        type: DataTypes.DOUBLE,
        allowNull: true,
      },
      ...flagFields,
      ...auditFields,
     },
     {
       sequelize,
       modelName: 'CallAndRcpaStatusReport',
       tableName: 'call_and_rcpa_status_report',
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

   CallAndRcpaStatusReport.removeAttribute('id');

   return CallAndRcpaStatusReport;
 };
