// Common validation helpers
// UUID v4 format: 8-4-4-4-12 hex characters

/**
 * Check if a value is a valid UUID string.
 *
 * @param {string} value
 * @returns {boolean}
 */
export const isValidUuid = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(trimmed);
};

/**
 * Validates that a value is a safe PostgreSQL identifier (letters, digits, underscores only).
 * Throws if the value contains any character that could enable SQL injection when the
 * identifier is interpolated directly into a query string.
 *
 * @param {string} value - The identifier to validate (e.g. schema or table name).
 * @param {string} label - Human-readable label used in the error message.
 * @returns {string} The original value, for convenient inline use.
 */
export const validateIdentifier = (value, label) => {
  if (!/^\w+$/.test(value)) {
    throw new Error(`Unsafe SQL identifier for ${label}: ${value}`);
  }
  return value;
};

