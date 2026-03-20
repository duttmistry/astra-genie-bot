'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sample_and_promo_report', {
      EMPLOYEE_CD: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      EMPLOYEE_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      EMPLOYEE_NAME_DESC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      EMP_POSITION_CODE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      EMP_POSITION: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      EMP_HQ_NAME: {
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
      DIVISION_CODE_1: {
        type: Sequelize.BIGINT,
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
      ASM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ASM_ALIGNMENT_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_EMP_CODE: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      RSM_EMP_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      RSM_ALIGNMENT_NAME: {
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
      SM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SM_ALIGNMENT_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      NSM_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DH_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      VH_ALIGNMENT_ID: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      TIME_KEY: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      TIME_KEY_DESC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      TIME_ID: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      TIME_DESC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      EMP_HQ_NAME_1: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CEGEDIM_CUSTOMER_ID: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      DRL_CUSTOMER_OCE_ID: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      DOCTOR_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOCTOR_NAME_DESC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SPECIALITY_DESC: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CLASSIFICATION_TYPE: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOCTOR_SEGMENT: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOCTOR_TAGGING: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      CUSTOMER_TYPE: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      DOCTOR_CATEGORY: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SAMPLE_TYPE: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SAMPLE_NAME: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SAMPLE_INFO: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      SAMPLE_QUANTITY: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      SAMPLE_VALUE: {
        type: Sequelize.DOUBLE,
        allowNull: true,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('sample_and_promo_report');
  },
};

