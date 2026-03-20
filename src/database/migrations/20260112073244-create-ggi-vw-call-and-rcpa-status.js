'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('call_and_rcpa_status_report', {
      TIME_KEY: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      EMP_POSITION_CD: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      EMPLOYEE_CD: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      EMPLOYEE_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DIVISION_CODE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      EMP_DIVISION: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      EMP_HQ_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_ALIGNMENT_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_EMP_CODE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      ASM_EMP_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SM_ALIGNMENT_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SM_EMP_CODE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      SM_EMP_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DRL_CUSTOMER_OCE_ID: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      CEGEDIM_CUSTOMER_ID: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      DOCTOR_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CLASSIFICATION_TYPE: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SPECIALITY_CODE: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      GSPED_DOC_RCPAED: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      GSP_DOC_RCPAED_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RCPA_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RCPA_FLAG_MTH: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      LATEST_RCPA_DATE: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      MTH_BRAND_RCPAED: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      QTR_BRAND_RCPAED: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_JCC_QTR: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_JCC_QTR: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SM_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      NSM_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DH_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      VH_JCC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_FOCUSED_DOCTOR: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_FOCUSED_DOCTOR: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CRM_DOC_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DIGICX_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      MEDVOL_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DIV_SUPER_CORE_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOC_TAGGING: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOC_TAGGING_FLAG: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CIS_SCORE: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      PHYSICAL_VISIT_MADE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      DIGITAL_VISIT_MADE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      NUMBER_OF_QUICKBYTES: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      NUMBER_RCPAED: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      DRL_RCPA: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      COMP_BRAND_COUNT: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      COMP_RCPA: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      MRK_POTENTIAL: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      DRL_TARGET: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      POB_QUANTITY: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
      POB_ORDER_VALUE: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('call_and_rcpa_status_report');
  },
};

