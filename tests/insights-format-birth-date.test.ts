import { describe, expect, it } from 'vitest';
import { formatBirthDate } from '../src/index.js';

describe('formatBirthDate', () => {
  it('formats in Arabic by default and honours other locales', () => {
    const ar = formatBirthDate('29901150101234');
    expect(ar).toContain('يناير');
    expect(formatBirthDate('29901150101234', 'en-GB')).toBe('15 January 1999');
    expect(formatBirthDate('29901150101234', 'en-US',
      { year: 'numeric', month: '2-digit', day: '2-digit' })).toBe('01/15/1999');
  });
  it('returns null for invalid IDs', () => {
    expect(formatBirthDate('invalid')).toBeNull();
    expect(formatBirthDate('29902300101234')).toBeNull();
  });
});
