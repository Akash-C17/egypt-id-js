import { describe, expect, it } from 'vitest';
import {
  getEgyptIdErrorMessage,
  validateEgyptIdDetailed,
  type EgyptIdErrorCode,
} from '../src/index.js';

// Every member of the EgyptIdErrorCode union. The `satisfies` clause
// makes this list fail typecheck if a code is renamed or removed, and
// the exhaustiveness test below fails if a new code ships without a
// message in either locale.
const ALL_CODES = [
  'empty',
  'non-digit',
  'invalid-length',
  'invalid-century',
  'invalid-date',
  'future-date',
  'unknown-governorate',
  'invalid-reference-date',
] as const satisfies readonly EgyptIdErrorCode[];

describe('getEgyptIdErrorMessage', () => {
  it('returns a non-empty message for every code in both locales', () => {
    for (const code of ALL_CODES) {
      for (const locale of ['en', 'ar'] as const) {
        const message = getEgyptIdErrorMessage(code, locale);
        expect(message, `${code}/${locale}`).toBeTypeOf('string');
        expect(message!.length).toBeGreaterThan(0);
      }
    }
  });

  it('defaults to English and gives Arabic for ar', () => {
    expect(getEgyptIdErrorMessage('empty')).toBe('National ID is required.');
    expect(getEgyptIdErrorMessage('empty', 'ar')).toBe('الرقم القومي مطلوب.');
    expect(getEgyptIdErrorMessage('invalid-length', 'ar')).toContain('14');
  });

  it('returns null for unknown codes and locales, never throws', () => {
    expect(getEgyptIdErrorMessage('nope')).toBeNull();
    expect(getEgyptIdErrorMessage('empty', 'fr')).toBeNull();
    expect(getEgyptIdErrorMessage(undefined)).toBeNull();
    expect(getEgyptIdErrorMessage(null, null)).toBeNull();
    expect(getEgyptIdErrorMessage(42, {})).toBeNull();
    expect(() => getEgyptIdErrorMessage(Symbol('x'))).not.toThrow();
  });

  it('returns null for inherited Object.prototype keys, not the member', () => {
    // Regression: a plain `MESSAGES[locale][code]` lookup resolved
    // Object.prototype members, returning e.g. the Object constructor
    // function for code "constructor" instead of null.
    const inheritedKeys = [
      'constructor',
      'toString',
      'toLocaleString',
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      'valueOf',
      '__proto__',
      '__defineGetter__',
      '__defineSetter__',
      '__lookupGetter__',
      '__lookupSetter__',
    ];
    for (const key of inheritedKeys) {
      expect(getEgyptIdErrorMessage(key), key).toBeNull();
      expect(getEgyptIdErrorMessage(key, 'en'), key).toBeNull();
      expect(getEgyptIdErrorMessage(key, 'ar'), key).toBeNull();
      // Inherited keys are not valid locales either.
      expect(getEgyptIdErrorMessage('empty', key), key).toBeNull();
    }
    expect(getEgyptIdErrorMessage('empty')).toBe('National ID is required.');
  });

  it('messages never echo digits from an input ID', () => {
    const fabricated = '29902309901234';
    for (const code of ALL_CODES) {
      for (const locale of ['en', 'ar'] as const) {
        const message = getEgyptIdErrorMessage(code, locale)!;
        expect(message).not.toContain(fabricated);
        // No long digit runs: the only digits allowed are the fixed
        // "14" (length) and "2 or 3" (century) hints.
        expect(message).not.toMatch(/\d{3,}/);
      }
    }
  });

  it('covers every code validateEgyptIdDetailed can actually return', () => {
    const ref = new Date(Date.UTC(2026, 0, 15));
    const cases: Array<[string, Date]> = [
      ['', ref],
      ['2990115010123a', ref],
      ['2990115', ref],
      ['49901150101234', ref],
      ['29902300101234', ref],
      ['32612310101234', ref],
      ['29901159901234', ref],
      ['29901150101234', new Date(Number.NaN)],
    ];
    const seen = new Set<string>();
    for (const [id, date] of cases) {
      for (const error of validateEgyptIdDetailed(id, date).errors) {
        seen.add(error.code);
        expect(getEgyptIdErrorMessage(error.code, 'ar')).not.toBeNull();
        expect(getEgyptIdErrorMessage(error.code, 'en')).not.toBeNull();
      }
    }
    expect([...seen].sort()).toEqual([...ALL_CODES].sort());
  });
});
