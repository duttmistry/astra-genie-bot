import { describe, expect, test } from '@jest/globals';
import { sanitizeEmailHeader } from '../../../src/utils/email.util.js';

describe('email.util - sanitizeEmailHeader', () => {
  test('returns null for null and undefined', () => {
    expect(sanitizeEmailHeader(null)).toBeNull();
    expect(sanitizeEmailHeader(undefined)).toBeNull();
  });

  test('converts non-string values to string', () => {
    expect(sanitizeEmailHeader(123)).toBe('123');
    expect(sanitizeEmailHeader(true)).toBe('true');
    // Objects/arrays are stringified via String()
    expect(sanitizeEmailHeader({ foo: 'bar' })).toBe('[object Object]');
    expect(sanitizeEmailHeader(['a', 'b'])).toBe('a,b');
  });

  test('trims whitespace for plain string values', () => {
    expect(sanitizeEmailHeader('  user@example.com  ')).toBe('user@example.com');
    expect(sanitizeEmailHeader('no-spaces')).toBe('no-spaces');
    expect(sanitizeEmailHeader('')).toBe('');
    expect(sanitizeEmailHeader('   ')).toBe('');
  });

  test('strips surrounding double quotes and trims inner value', () => {
    expect(sanitizeEmailHeader('"user@example.com"')).toBe('user@example.com');
    expect(sanitizeEmailHeader('  " user@example.com "  ')).toBe('user@example.com');
    expect(sanitizeEmailHeader('""')).toBe('');
    expect(sanitizeEmailHeader('"  "')).toBe('');
  });

  test('strips surrounding single quotes and trims inner value', () => {
    expect(sanitizeEmailHeader("'user@example.com'")).toBe('user@example.com');
    expect(sanitizeEmailHeader("  ' user@example.com '  ")).toBe('user@example.com');
    expect(sanitizeEmailHeader("''")).toBe('');
    expect(sanitizeEmailHeader("  '  ' ")).toBe('');
  });

  test('does not strip unmatched or mixed quotes', () => {
    expect(sanitizeEmailHeader('"user@example.com')).toBe('"user@example.com');
    expect(sanitizeEmailHeader("user@example.com'")).toBe("user@example.com'");
    expect(sanitizeEmailHeader("'user@example.com\"")).toBe("'user@example.com\"");
  });
});

