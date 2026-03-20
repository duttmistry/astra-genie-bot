'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    // Add unique constraint on row_fp
    await queryInterface.addConstraint(
      { schema, tableName: 'PC_HIERARCHY' },
      {
        fields: ['row_fp'],
        type: 'unique',
        name: 'unique_row_fp_pc_hierarchy',
      }
    );

    // Add index on row_fp
    await queryInterface.addIndex({ schema, tableName: 'PC_HIERARCHY' }, ['row_fp'], {
      name: 'idx_row_fp_pc_hierarchy',
    });
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    // Remove index
    await queryInterface.removeIndex(
      { schema, tableName: 'PC_HIERARCHY' },
      'idx_row_fp_pc_hierarchy'
    );

    // Remove unique constraint
    await queryInterface.removeConstraint(
      { schema, tableName: 'PC_HIERARCHY' },
      'unique_row_fp_pc_hierarchy'
    );
  },
};
