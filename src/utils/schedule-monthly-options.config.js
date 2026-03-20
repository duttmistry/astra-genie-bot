/**
 * Monthly schedule options – single source of truth for all schedule APIs.
 * Add/remove/edit items in MONTHLY_SCHEDULE_OPTIONS.options; validation and APIs use this automatically.
 *
 * MAX_MONTHLY_OPTIONS_PER_CATEGORY: how many options the user can select per category (1 = one per category, 2 = two per category, etc.).
 */
export const MAX_MONTHLY_OPTIONS_PER_CATEGORY = 1;

export const MONTHLY_SCHEDULE_OPTIONS = {
  options: [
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
};

/** All valid option_key values (lowercase) – derived from MONTHLY_SCHEDULE_OPTIONS.options */
export function getMonthlyOptionKeys() {
  const keys = [
    ...new Set(MONTHLY_SCHEDULE_OPTIONS.options.map((o) => o.option_key.trim().toLowerCase())),
  ];
  return keys;
}

/** Map option_key (lowercase) -> category_key */
const optionKeyToCategoryKey = (() => {
  const map = {};
  for (const o of MONTHLY_SCHEDULE_OPTIONS.options) {
    map[o.option_key.trim().toLowerCase()] = o.category_key;
  }
  return map;
})();

/** Unique category_key values (order preserved by first occurrence) */
export function getMonthlyCategoryKeys() {
  const seen = new Set();
  const keys = [];
  for (const o of MONTHLY_SCHEDULE_OPTIONS.options) {
    if (!seen.has(o.category_key)) {
      seen.add(o.category_key);
      keys.push(o.category_key);
    }
  }
  return keys;
}

/** Max total options allowed (categories * max per category) for MONTHLY */
export function getMaxMonthlyOptionsTotal() {
  return getMonthlyCategoryKeys().length * MAX_MONTHLY_OPTIONS_PER_CATEGORY;
}

export function getCategoryKeyByOptionKey(optionKey) {
  if (optionKey == null) return null;
  return optionKeyToCategoryKey[String(optionKey).trim().toLowerCase()] ?? null;
}

/**
 * Validate selected option_keys: each must be valid, and per category count must be <= MAX_MONTHLY_OPTIONS_PER_CATEGORY.
 * @param {string[]} optionKeys - array of lowercase option_key
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateMonthlyOptionsPerCategory(optionKeys) {
  const validKeys = getMonthlyOptionKeys();
  const maxPerCategory = MAX_MONTHLY_OPTIONS_PER_CATEGORY;

  for (const key of optionKeys) {
    if (!validKeys.includes(key)) {
      return {
        valid: false,
        error: `Invalid dayOfMonth option: ${key}. Must be one of: ${validKeys.join(', ')}`,
      };
    }
  }

  const countByCategory = {};
  for (const key of optionKeys) {
    const cat = getCategoryKeyByOptionKey(key);
    if (cat) {
      countByCategory[cat] = (countByCategory[cat] || 0) + 1;
    }
  }
  for (const [category, count] of Object.entries(countByCategory)) {
    if (count > maxPerCategory) {
      return {
        valid: false,
        error: `You can select at most ${maxPerCategory} option(s) per category. Category "${category}" has ${count} selected.`,
      };
    }
  }
  return { valid: true };
}

/**
 * Response shape for APIs that return monthly schedule options (e.g. GET /schedules/monthly-options).
 * Single source of truth: add/edit MONTHLY_SCHEDULE_OPTIONS.options and this response updates automatically.
 */
export function getMonthlyScheduleOptionsResponse() {
  return {
    options: MONTHLY_SCHEDULE_OPTIONS.options.map((o) => ({ ...o })),
  };
}
