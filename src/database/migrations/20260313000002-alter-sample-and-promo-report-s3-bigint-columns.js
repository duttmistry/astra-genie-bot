'use strict';

/**
 * Migration: Alter tm_position_id, division_code, customer_oce_id, customer_id
 * from INTEGER to BIGINT in sample_and_promo_report_s3.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'sample_and_promo_report_s3';

    await queryInterface.changeColumn({ schema, tableName }, 'tm_position_id', {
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
  },

  async down(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';
    const tableName = 'sample_and_promo_report_s3';

    await queryInterface.changeColumn({ schema, tableName }, 'tm_position_id', {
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
  },
};
