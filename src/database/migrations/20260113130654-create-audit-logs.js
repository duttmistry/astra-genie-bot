'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      { schema: 'gg_india_sfe', tableName: 'audit_logs' },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },

        event_name: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        action_value: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        description: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        category: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        severity: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        typical_outcome: {
          type: Sequelize.TEXT,
          allowNull: false,
        },

        logged_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('NOW()'),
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

    // Indexes for fast search
    await queryInterface.addIndex({ schema: 'gg_india_sfe', tableName: 'audit_logs' }, [
      'action_value',
    ]);

    await queryInterface.addIndex({ schema: 'gg_india_sfe', tableName: 'audit_logs' }, [
      'category',
    ]);

    await queryInterface.addIndex({ schema: 'gg_india_sfe', tableName: 'audit_logs' }, [
      'severity',
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'audit_logs',
    });
  },
};
