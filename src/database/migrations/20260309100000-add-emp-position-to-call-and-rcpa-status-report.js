'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableRef = { tableName: 'call_and_rcpa_status_report', schema: 'gg_india_sfe' };
    const addColumn = async (name, options) => {
      try {
        await queryInterface.addColumn(tableRef, name, options);
      } catch (error) {
        if (error?.original?.code === '42701') return;
        throw error;
      }
    };

    await addColumn('EMP_POSITION', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await addColumn('RSM_EMP_CODE', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await addColumn('RSM_EMP_NAME', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await addColumn('RSM_ALIGNMENT_ID', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await addColumn('RSM_ALIGNMENT_NAME', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface, _Sequelize) {
    const tableRef = { schema: 'gg_india_sfe', tableName: 'call_and_rcpa_status_report' };
    const remove = (name) => queryInterface.removeColumn(tableRef, name);
    await remove('RSM_ALIGNMENT_NAME');
    await remove('RSM_ALIGNMENT_ID');
    await remove('RSM_EMP_NAME');
    await remove('RSM_EMP_CODE');
    await remove('EMP_POSITION');
  },
};
