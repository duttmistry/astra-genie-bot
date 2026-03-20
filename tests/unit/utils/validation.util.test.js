import { describe, expect, test } from '@jest/globals';
import { isValidUuid, validateIdentifier } from '../../../src/utils/validation.util.js';

describe('validation.util - isValidUuid', () => {
  test('returns false for non-string values', () => {
    expect(isValidUuid(null)).toBe(false);
    expect(isValidUuid(undefined)).toBe(false);
    expect(isValidUuid(123)).toBe(false);
    expect(isValidUuid(true)).toBe(false);
    expect(isValidUuid({})).toBe(false);
    expect(isValidUuid([])).toBe(false);
  });

  test('returns false for empty or whitespace-only string', () => {
    expect(isValidUuid('')).toBe(false);
    expect(isValidUuid('   ')).toBe(false);
    expect(isValidUuid('\t')).toBe(false);
  });

  test('returns true for valid UUID lowercase', () => {
    const valid = '550e8400-e29b-41d4-a716-446655440000';
    expect(isValidUuid(valid)).toBe(true);
  });

  test('returns true for valid UUID uppercase', () => {
    const valid = '550E8400-E29B-41D4-A716-446655440000';
    expect(isValidUuid(valid)).toBe(true);
  });

  test('returns true for valid UUID with surrounding whitespace trimmed', () => {
    expect(isValidUuid('  550e8400-e29b-41d4-a716-446655440000  ')).toBe(true);
  });

  test('returns false for invalid UUID format - wrong segment lengths', () => {
    expect(isValidUuid('550e840-e29b-41d4-a716-446655440000')).toBe(false);
    expect(isValidUuid('550e8400-e29b-41d4-a716-44665544000')).toBe(false);
    expect(isValidUuid('550e8400-e29b-41d4-a716-4466554400000')).toBe(false);
  });

  test('returns false for invalid UUID format - missing hyphens', () => {
    expect(isValidUuid('550e8400e29b41d4a716446655440000')).toBe(false);
  });

  test('returns false for invalid UUID format - invalid characters', () => {
    expect(isValidUuid('550e8400-e29b-41d4-a716-44665544000g')).toBe(false);
    expect(isValidUuid('550e8400-e29b-41d4-a716-44665544000!')).toBe(false);
  });

  test('returns false for too short or too long strings', () => {
    expect(isValidUuid('550e8400-e29b-41d4-a716')).toBe(false);
    expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000-extra')).toBe(false);
  });
});

describe('validation.util - validateIdentifier', () => {
  test('returns the original identifier when it is safe', () => {
    expect(validateIdentifier('safe_name_123', 'table')).toBe('safe_name_123');
  });

  test('throws when identifier contains unsafe characters', () => {
    expect(() => validateIdentifier('unsafe-name', 'table')).toThrow(
      'Unsafe SQL identifier for table: unsafe-name'
    );
    expect(() => validateIdentifier('schema.name', 'schema')).toThrow(
      'Unsafe SQL identifier for schema: schema.name'
    );
  });
});
