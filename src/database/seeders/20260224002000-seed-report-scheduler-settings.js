'use strict';

const { MAX_SCHEDULE_OPTIONS_PER_WEEKLY, MAX_SCHEDULE_OPTIONS_PER_MONTHLY } = require("../../modules/schedule/constants/schedule.constants");

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      [
        {
          key: 'report_scheduler_supported_frequencies',
          value: JSON.stringify(['daily', 'weekly', 'monthly']),
          information: 'Supported scheduler frequencies for report scheduling',
          section: 'REPORT_SCHEDULER',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
        {
          key: 'report_scheduler_frequency_configs',
          value: JSON.stringify({
            daily: {
              frequency: 'daily',
              is_scheduled: false,
              has_options: false,
              is_category_select: false,
              is_multi_select: false,
            },
            weekly: {
              frequency: 'weekly',
              is_scheduled: false,
              has_options: true,
              is_category_select: false,
              max_select_limit: MAX_SCHEDULE_OPTIONS_PER_WEEKLY,
              is_multi_select: true,
              options: [
                {
                  option_key: 'monday',
                  option_name: 'Monday',
                  option_order: 1,
                  is_selected: false,
                },
                {
                  option_key: 'tuesday',
                  option_name: 'Tuesday',
                  option_order: 2,
                  is_selected: false,
                },
                {
                  option_key: 'wednesday',
                  option_name: 'Wednesday',
                  option_order: 3,
                  is_selected: false,
                },
                {
                  option_key: 'thursday',
                  option_name: 'Thursday',
                  option_order: 4,
                  is_selected: false,
                },
                {
                  option_key: 'friday',
                  option_name: 'Friday',
                  option_order: 5,
                  is_selected: false,
                },
                {
                  option_key: 'saturday',
                  option_name: 'Saturday',
                  option_order: 6,
                  is_selected: false,
                },
                {
                  option_key: 'sunday',
                  option_name: 'Sunday',
                  option_order: 7,
                  is_selected: false,
                },
              ],
            },
            monthly: {
              frequency: 'monthly',
              is_scheduled: false,
              has_options: true,
              is_category_select: true,
              max_select_limit: MAX_SCHEDULE_OPTIONS_PER_MONTHLY,
              is_multi_select: true,
              options: [
                // month_start
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'first_working_day',
                  option_name: 'First Working Day',
                  option_order: 1,
                  is_selected: false,
                },
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'second_working_day',
                  option_name: '2nd Working Day',
                  option_order: 2,
                  is_selected: false,
                },
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'third_working_day',
                  option_name: '3rd Working Day',
                  option_order: 3,
                  is_selected: false,
                },
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'first_3_working_days',
                  option_name: 'First 3 Working Days',
                  option_order: 4,
                  is_selected: false,
                },
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'first_4_working_days',
                  option_name: 'First 4 Working Days',
                  option_order: 5,
                  is_selected: false,
                },
                {
                  category_key: 'month_start',
                  category_name: 'Month Start',
                  category_order: 1,
                  option_key: 'first_7_working_days',
                  option_name: 'First 7 Working Days',
                  option_order: 6,
                  is_selected: false,
                },
                // early_bird
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'two_days_before_early_bird',
                  option_name: '2 Days Before Early Bird',
                  option_order: 1,
                  is_selected: false,
                },
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'day_before_early_bird',
                  option_name: 'Day Before Early Bird',
                  option_order: 2,
                  is_selected: false,
                },
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'early_bird',
                  option_name: 'Early Bird',
                  option_order: 3,
                  is_selected: false,
                },
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'day_after_early_bird',
                  option_name: 'Day After Early Bird',
                  option_order: 4,
                  is_selected: false,
                },
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'two_days_after_early_bird',
                  option_name: '2 Days After Early Bird',
                  option_order: 5,
                  is_selected: false,
                },
                {
                  category_key: 'early_bird',
                  category_name: 'Early Bird',
                  category_order: 2,
                  option_key: 'five_days_of_early_bird',
                  option_name: '5 Days of Early Bird',
                  option_order: 6,
                  is_selected: false,
                },
                // month_end
                {
                  category_key: 'month_end',
                  category_name: 'Month End',
                  category_order: 3,
                  option_key: 'last_7_days_of_month_end',
                  option_name: 'Last 7 Days of Month End',
                  option_order: 1,
                  is_selected: false,
                },
                {
                  category_key: 'month_end',
                  category_name: 'Month End',
                  category_order: 3,
                  option_key: 'last_5_days_of_month_end',
                  option_name: 'Last 5 Days of Month End',
                  option_order: 2,
                  is_selected: false,
                },
                {
                  category_key: 'month_end',
                  category_name: 'Month End',
                  category_order: 3,
                  option_key: 'last_3_days_of_month_end',
                  option_name: 'Last 3 Days of Month End',
                  option_order: 3,
                  is_selected: false,
                },
                {
                  category_key: 'month_end',
                  category_name: 'Month End',
                  category_order: 3,
                  option_key: 'last_day_of_month_end',
                  option_name: 'Last Day of Month End',
                  option_order: 4,
                  is_selected: false,
                },
              ],
            },
          }),
          information: 'Scheduler frequency configuration (daily/weekly/monthly options)',
          section: 'REPORT_SCHEDULER',
          created_at: Sequelize.fn('NOW'),
          updated_at: Sequelize.fn('NOW'),
        },
      ],
      {
        ignoreDuplicates: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      {
        tableName: 'site_settings',
        schema: 'gg_india_sfe',
      },
      {
        key: {
          [Sequelize.Op.in]: [
            'report_scheduler_supported_frequencies',
            'report_scheduler_frequency_configs',
          ],
        },
      }
    );
  },
};

