/**
 * Parse stdout from migration runner into a structured summary + details.
 */
export const parseMigrationOutput = (stdout = '') => {
  const lines = stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const details = [];
  let executed = 0;
  let reverted = 0;
  let skipped = 0;

  for (const line of lines) {
    // Forward migrations (migrate)
    if (line.includes(': migrated')) {
      executed++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'executed',
      });
    }

    // Undo (revert) migrations (undo / undo:all)
    if (line.includes(': reverted')) {
      reverted++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'reverted',
      });
    }

    // Already executed / skipped migrations
    if (line.includes(': already executed')) {
      skipped++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'skipped',
        reason: 'Already executed',
      });
    }
  }

  return {
    summary: {
      executed,
      reverted,
      skipped,
      failed: 0,
    },
    details,
    raw: lines.join('\n'),
  };
};

/**
 * Parse stdout from custom seeder runner into the same shape
 * as migrations (summary, details, raw).
 *
 * Seed output patterns (from scripts/run-seeders.js):
 * - "== <name>: seeding ======="
 * - "== <name>: seeded ======="
 * - "== <name>: already executed, skipping"
 * - "== <name>: reverting ======="
 * - "== <name>: reverted ======="
 */
export const parseSeederOutput = (stdout = '') => {
  const lines = stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const details = [];
  let executed = 0;
  let reverted = 0;
  let skipped = 0;

  for (const line of lines) {
    // Successful seed run
    if (line.includes(': seeded')) {
      executed++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'executed',
      });
    }

    // Reverted seed (undo / undo:all)
    if (line.includes(': reverted')) {
      reverted++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'reverted',
      });
    }

    // Seed already executed / skipped
    if (line.includes(': already executed, skipping')) {
      skipped++;
      details.push({
        name: line.split(':')[0].replace('==', '').trim(),
        status: 'skipped',
        reason: 'Already executed',
      });
    }
  }

  return {
    summary: {
      executed,
      reverted,
      skipped,
      failed: 0,
    },
    details,
    raw: lines.join('\n'),
  };
};
