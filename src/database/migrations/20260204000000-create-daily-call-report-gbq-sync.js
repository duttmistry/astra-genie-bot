'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'daily_call_report_gbq_sync' },
      {
        EMPLOYEE_CD: { type: Sequelize.BIGINT, allowNull: true },
        EMPLOYEE_NAME: { type: Sequelize.STRING(255), allowNull: true },
        EMPLOYEE_NAME_DESC: { type: Sequelize.STRING(255), allowNull: true },
        EMP_POSITION_CODE: { type: Sequelize.BIGINT, allowNull: true },
        EMP_POSITION: { type: Sequelize.STRING(255), allowNull: true },
        EMP_HQ_ID: { type: Sequelize.BIGINT, allowNull: true },
        DIVISION_CODE: { type: Sequelize.BIGINT, allowNull: true },
        EMP_DIVISION: { type: Sequelize.STRING(255), allowNull: true },
        div_code: { type: Sequelize.BIGINT, allowNull: true },
        ASM_EMP_CODE: { type: Sequelize.BIGINT, allowNull: true },
        ASM_EMP_NAME: { type: Sequelize.STRING(255), allowNull: true },
        ASM_EMP_NAME_1: { type: Sequelize.STRING(255), allowNull: true },
        ASM_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },
        ASM_ALIGNMENT_NAME: { type: Sequelize.STRING(255), allowNull: true },
        RSM_EMP_CODE: { type: Sequelize.BIGINT, allowNull: true },
        RSM_EMP_NAME: { type: Sequelize.STRING(255), allowNull: true },
        RSM_EMP_NAME_1: { type: Sequelize.STRING(255), allowNull: true },
        RSM_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },
        RSM_ALIGNMENT_NAME: { type: Sequelize.STRING(255), allowNull: true },
        SM_EMP_CODE: { type: Sequelize.BIGINT, allowNull: true },
        SM_EMP_NAME: { type: Sequelize.STRING(255), allowNull: true },
        SM_EMP_NAME_1: { type: Sequelize.STRING(255), allowNull: true },
        SM_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },
        SM_ALIGNMENT_NAME: { type: Sequelize.STRING(255), allowNull: true },
        NSM_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },
        DH_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },
        VH_ALIGNMENT_ID: { type: Sequelize.STRING(255), allowNull: true },

        // Dates stored as TEXT (no parsing issues)
        TIME_KEY: { type: Sequelize.TEXT, allowNull: true },
        TIME_KEY_DESC: { type: Sequelize.STRING(255), allowNull: true },
        TIME_id: { type: Sequelize.TEXT, allowNull: true },
        TIME_DESC: { type: Sequelize.STRING(255), allowNull: true },

        EMP_HQ_NAME: { type: Sequelize.STRING(255), allowNull: true },
        DRL_CUSTOMER_OCE_ID: { type: Sequelize.BIGINT, allowNull: true },
        CEGEDIM_CUSTOMER_ID: { type: Sequelize.DOUBLE, allowNull: true },
        DOCTOR_NAME: { type: Sequelize.STRING(255), allowNull: true },
        DOCTOR_NAME_DESC: { type: Sequelize.STRING(255), allowNull: true },
        SPECIALITY_DESC: { type: Sequelize.STRING(255), allowNull: true },
        CLASSIFICATION_TYPE: { type: Sequelize.STRING(255), allowNull: true },
        DOCTOR_SEGMENT: { type: Sequelize.STRING(255), allowNull: true },
        DOCTOR_TAGGING: { type: Sequelize.TEXT, allowNull: true },
        CUSTOMER_TYPE: { type: Sequelize.STRING(255), allowNull: true },
        DOCTOR_CATEGORY: { type: Sequelize.STRING(255), allowNull: true },

        CALL_SUBMIT_DATE: { type: Sequelize.TEXT, allowNull: true },
        EVENT_DATE: { type: Sequelize.TEXT, allowNull: true },

        CALL_EVENT_TIME: { type: Sequelize.STRING(255), allowNull: true },
        CALL_EVENT_TIME_CATEGORY: { type: Sequelize.STRING(255), allowNull: true },
        CALL_EVENT_TIME_CATEGORY_DESC: { type: Sequelize.STRING(255), allowNull: true },
        CALL_EVENT_TIME_SLOT: { type: Sequelize.STRING(255), allowNull: true },
        CEGEDIM_EVENT_ID: { type: Sequelize.BIGINT, allowNull: true },
        SOURCE: { type: Sequelize.STRING(255), allowNull: true },
        JCC_FLG: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_ASM: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_RSM: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_SM: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_NSM: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_DH: { type: Sequelize.STRING(255), allowNull: true },
        JCC_NAME_VH: { type: Sequelize.STRING(255), allowNull: true },

        TIME_id_1: { type: Sequelize.TEXT, allowNull: true },
        TIME_DESC_1: { type: Sequelize.STRING(255), allowNull: true },

        E_DETAIL_FLG: { type: Sequelize.STRING(255), allowNull: true },
        E_DETAIL_FLG_desc: { type: Sequelize.STRING(255), allowNull: true },
        SUPER_CORE_PLUS_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        SUPER_CORE_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        DIGICX_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        MEDVOL_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        PV_ADDITION_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        PV_FREQUENCY_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        DIV_SUPER_CORE_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        DIV_SUPER_CORE_STAR_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        DSC_REGAIN_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        SOG_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        SOG_HVI_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        READY_KARE_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        ASM_FOCUSED_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        RSM_FOCUSED_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        ASM_TOP_50_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        RSM_TOP_50_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        TM_TOP_30_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        CRM_DOC_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        ASM_TOP_N_FLAG: { type: Sequelize.STRING(255), allowNull: true },
        POB_VALUE: { type: Sequelize.DOUBLE, allowNull: true },
        POB_UNITS: { type: Sequelize.DOUBLE, allowNull: true },
        POB_ORDERS: { type: Sequelize.BIGINT, allowNull: true },

        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },

        '2026-01-19 10:48:02.578001+00': {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        '2026-01-19 10:48:02.581682+00': {
          type: Sequelize.STRING(50),
          allowNull: true,
        },

        AOP_FLAG: { type: Sequelize.STRING(255), allowNull: true },
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'daily_call_report_gbq_sync' });
  },
};