/**
 * Email-related utility helpers.
 */

/**
 * Helper function to sanitize and normalize an email-like header value.
 * Handles cases like: email: "", email: "  ", email: '""', numbers, etc.
 *
 * - null / undefined → null
 * - non-string values → String(value)
 * - trims whitespace
 * - strips matching leading/trailing single or double quotes
 */
export const sanitizeEmailHeader = (email) => {
  if (email === null || email === undefined) {
    return null;
  }

  if (typeof email !== 'string') {
    return String(email);
  }

  let cleaned = email.trim();

  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
};

