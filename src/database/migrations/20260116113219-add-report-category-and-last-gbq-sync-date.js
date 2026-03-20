'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Check if columns already exist before adding them (idempotent migration)
    const tableName = { schema: 'gg_india_sfe', tableName: 'report_master' };
    const [results] = await queryInterface.sequelize.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'gg_india_sfe' 
        AND table_name = 'report_master'
        AND column_name IN ('category_title', 'category_key', 'last_gbq_data_sync_date');
    `);

    const existingColumns = results.map((row) => row.column_name);

    // Add category_title column if it doesn't exist
    if (!existingColumns.includes('category_title')) {
      await queryInterface.addColumn(tableName, 'category_title', {
        type: Sequelize.TEXT,
        allowNull: false,
        defaultValue: 'Vision Report', // Default category title for existing records
      });
    }

    // Add category_key column if it doesn't exist
    if (!existingColumns.includes('category_key')) {
      await queryInterface.addColumn(tableName, 'category_key', {
        type: Sequelize.TEXT,
        allowNull: false,
        defaultValue: 'vision_report', // Default category key for existing records
      });
    }

    // Add last_gbq_data_sync_date column if it doesn't exist
    if (!existingColumns.includes('last_gbq_data_sync_date')) {
      await queryInterface.addColumn(tableName, 'last_gbq_data_sync_date', {
        type: Sequelize.DATE,
        allowNull: true, // Nullable - will be set when data is synced
      });

      // Add comment to last_gbq_data_sync_date column using raw SQL
      await queryInterface.sequelize.query(`
        COMMENT ON COLUMN "gg_india_sfe"."report_master"."last_gbq_data_sync_date" IS 'Last date when data was synced from Google BigQuery';
      `);
    }
  },

  async down(queryInterface, _Sequelize) {
    // Remove last_gbq_data_sync_date column first
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'last_gbq_data_sync_date'
    );

    // Remove category_key column
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'category_key'
    );

    // Remove category_title column
    await queryInterface.removeColumn(
      { schema: 'gg_india_sfe', tableName: 'report_master' },
      'category_title'
    );
  },
};
