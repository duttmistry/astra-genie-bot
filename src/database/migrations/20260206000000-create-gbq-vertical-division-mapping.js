'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    await queryInterface.createTable(
      { schema, tableName: 'gbq_vertical_division_mapping' },
      {
        DIVISION_CODE: { type: Sequelize.INTEGER, allowNull: true },
        EMP_DIVISION: { type: Sequelize.STRING(255), allowNull: true },
        CLUSTER_ACTUAL: { type: Sequelize.STRING(255), allowNull: true },
        TIME_KEY: { type: Sequelize.DATEONLY, allowNull: true },
        LOAD_DATE: { type: Sequelize.DATEONLY, allowNull: true },
        hash_key: { type: Sequelize.STRING(255), allowNull: true },
      }
    );
  },

  async down(queryInterface) {
    const schema = 'gg_india_sfe';
    await queryInterface.dropTable({ schema, tableName: 'gbq_vertical_division_mapping' });
  },
};
