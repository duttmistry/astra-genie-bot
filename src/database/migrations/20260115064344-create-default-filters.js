'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable(
      { schema: 'gg_india_sfe', tableName: 'default_filters' },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false
        },
  
        user_email: {
          type: Sequelize.STRING(150),
          allowNull: false
        },
  
        report_id: {
          type: Sequelize.TEXT,
          allowNull: false,
          references: {
            model: {
              schema: 'gg_india_sfe',
              tableName: 'report_master'
            },
            key: 'key'
          },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT'
        },
  
        filters: {
          type: Sequelize.JSONB,
          allowNull: false
        },
  
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('NOW()')
        },
  
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('NOW()')
        }
      }
    );
  
    // Prevent duplicate defaults per user per report
    await queryInterface.addConstraint(
      { schema: 'gg_india_sfe', tableName: 'default_filters' },
      {
        fields: ['user_email', 'report_id'],
        type: 'unique',
        name: 'default_filters_user_report_unique'
      }
    );
  
    // Helpful indexes
    await queryInterface.addIndex(
      { schema: 'gg_india_sfe', tableName: 'default_filters' },
      ['user_email']
    );
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'default_filters'
    });
  }
};
