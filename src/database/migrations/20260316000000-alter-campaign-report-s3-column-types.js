'use strict';

/**
 * Migration: Alter campaign_report_s3 column types.
 * - tm_position_id, tm_id, division_code, customer_oce_id, customer_id: INTEGER → BIGINT
 * - customer_tagging, doctor_category: STRING(255) → TEXT
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'campaign_report_s3';

    await queryInterface.changeColumn({ schema, tableName }, 'tm_position_id', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'tm_id', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'division_code', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_oce_id', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_id', {
      type: Sequelize.BIGINT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_tagging', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'doctor_category', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'campaign_report_s3';

    await queryInterface.changeColumn({ schema, tableName }, 'tm_position_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'tm_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'division_code', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_oce_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'customer_tagging', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.changeColumn({ schema, tableName }, 'doctor_category', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },
};
