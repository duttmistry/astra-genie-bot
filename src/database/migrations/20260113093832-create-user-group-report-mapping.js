'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      { schema: 'gg_india_sfe', tableName: 'user_group_report_mapping' },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },

        group_name: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        report_key: {
          type: Sequelize.TEXT,
          allowNull: false,
          references: {
            model: {
              schema: 'gg_india_sfe',
              tableName: 'report_master',
            },
            key: 'key',
          },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },

        is_active: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },

        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('NOW()'),
        },

        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('NOW()'),
        },
      }
    );

    // Prevent duplicate mappings for same group + report
    await queryInterface.addConstraint(
      { schema: 'gg_india_sfe', tableName: 'user_group_report_mapping' },
      {
        fields: ['group_name', 'report_key'],
        type: 'unique',
        name: 'ugrm_group_report_unique',
      }
    );

    // Index for fast lookup by group
    await queryInterface.addIndex(
      { schema: 'gg_india_sfe', tableName: 'user_group_report_mapping' },
      {
        fields: ['group_name'],
        name: 'idx_ugrm_group_name',
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'user_group_report_mapping',
    });
  },
};
