'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableRef = { tableName: 'sample_and_promo_report', schema: 'gg_india_sfe' };
    const addFlag = async (name) => {
      try {
        await queryInterface.addColumn(tableRef, name, {
          type: Sequelize.STRING(255),
          allowNull: true,
        });
      } catch (error) {
        // 42701 = duplicate_column (column already exists) in Postgres
        if (error?.original?.code === '42701') {
          return;
        }
        throw error;
      }
    };

    await addFlag('SUPER_CORE_PLUS_FLAG');
    await addFlag('SUPER_CORE_FLAG');
    await addFlag('DIGICX_FLAG');
    await addFlag('MEDVOL_FLAG');
    await addFlag('PV_ADDITION_FLAG');
    await addFlag('PV_FREQUENCY_FLAG');
    await addFlag('DIV_SUPER_CORE_FLAG');
    await addFlag('DIV_SUPER_CORE_STAR_FLAG');
    await addFlag('DSC_REGAIN_FLAG');
    await addFlag('SOG_FLAG');
    await addFlag('SOG_HVI_FLAG');
    await addFlag('READY_KARE_FLAG');
    await addFlag('ASM_FOCUSED_FLAG');
    await addFlag('RSM_FOCUSED_FLAG');
    await addFlag('ASM_TOP_50_FLAG');
    await addFlag('RSM_TOP_50_FLAG');
    await addFlag('TM_TOP_30_FLAG');
    await addFlag('CRM_DOC_FLAG');
    await addFlag('ASM_TOP_N_FLAG');
    await addFlag('AOP_FLAG');
  },

  async down(queryInterface, _Sequelize) {
    const tableRef = { tableName: 'sample_and_promo_report', schema: 'gg_india_sfe' };
    const removeFlag = (name) => queryInterface.removeColumn(tableRef, name);

    await removeFlag('SUPER_CORE_PLUS_FLAG');
    await removeFlag('SUPER_CORE_FLAG');
    await removeFlag('DIGICX_FLAG');
    await removeFlag('MEDVOL_FLAG');
    await removeFlag('PV_ADDITION_FLAG');
    await removeFlag('PV_FREQUENCY_FLAG');
    await removeFlag('DIV_SUPER_CORE_FLAG');
    await removeFlag('DIV_SUPER_CORE_STAR_FLAG');
    await removeFlag('DSC_REGAIN_FLAG');
    await removeFlag('SOG_FLAG');
    await removeFlag('SOG_HVI_FLAG');
    await removeFlag('READY_KARE_FLAG');
    await removeFlag('ASM_FOCUSED_FLAG');
    await removeFlag('RSM_FOCUSED_FLAG');
    await removeFlag('ASM_TOP_50_FLAG');
    await removeFlag('RSM_TOP_50_FLAG');
    await removeFlag('TM_TOP_30_FLAG');
    await removeFlag('CRM_DOC_FLAG');
    await removeFlag('ASM_TOP_N_FLAG');
    await removeFlag('AOP_FLAG');
  },
};

