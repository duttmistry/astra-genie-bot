'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      { schema: 'gg_india_sfe', tableName: 'report_schedules' },
      {
        id: {
          type: Sequelize.BIGINT,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        user_email: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        report_type: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        frequency: {
          type: Sequelize.STRING(20),
          allowNull: false,
        },
        schedule_time: {
          type: Sequelize.TIME,
          allowNull: false,
        },
        timezone: {
          type: Sequelize.STRING(64),
          allowNull: true,
          comment: 'IANA timezone e.g. Asia/Kolkata',
        },
        day_of_week: {
          type: Sequelize.STRING(20),
          allowNull: true,
        },
        day_of_month: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        last_run_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        next_run_at: {
          type: Sequelize.DATE,
          allowNull: true,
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

    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
        ADD CONSTRAINT report_schedules_frequency_check
        CHECK (frequency IN ('DAILY','WEEKLY','MONTHLY'));
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
        ADD CONSTRAINT report_schedules_day_of_week_check
        CHECK (day_of_week IS NULL OR day_of_week IN (
          'MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'
        ));
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE gg_india_sfe.report_schedules
        ADD CONSTRAINT report_schedules_day_of_month_check
        CHECK (day_of_month IS NULL OR (day_of_month BETWEEN 1 AND 31));
    `);

    await queryInterface.addIndex({ schema: 'gg_india_sfe', tableName: 'report_schedules' }, [
      'user_email',
    ]);
    await queryInterface.addIndex({ schema: 'gg_india_sfe', tableName: 'report_schedules' }, [
      'is_active',
      'next_run_at',
    ]);

    await queryInterface.sequelize.query(`
      COMMENT ON COLUMN gg_india_sfe.report_schedules.timezone IS 'IANA timezone e.g. Asia/Kolkata';
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      schema: 'gg_india_sfe',
      tableName: 'report_schedules',
    });
  },
};
