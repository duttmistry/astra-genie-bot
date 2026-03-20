'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Optional safety check (will fail if duplicates exist)
    await queryInterface.sequelize.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM gg_india_sfe.report_master
          GROUP BY "key"
          HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Duplicate report keys found. Fix before adding UNIQUE constraint.';
        END IF;
      END $$;
    `);

    // 2. Add UNIQUE constraint
    await queryInterface.addConstraint(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      {
        fields: ['key'],
        type: 'unique',
        name: 'report_master_key_unique',
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'report_master_key_unique'
    );
  },
};
