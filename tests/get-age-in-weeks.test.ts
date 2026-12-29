import { describe, expect, it } from 'vitest';
import { getAgeInDays, getAgeInWeeks } from '../src/index.js';

// Fabricated test ID: born 1999-01-15
const id = '29901150101234';

describe('getAgeInWeeks', () => {
  it('counts completed weeks at and before exact week boundaries', () => {
    expect(getAgeInWeeks(id, '1999-01-15')).toBe(0);
    expect(getAgeInWeeks(id, '1999-01-21')).toBe(0); // day before 1-week boundary
    expect(getAgeInWeeks(id, '1999-01-22')).toBe(1); // exact 1-week boundary
    expect(getAgeInWeeks(id, '1999-01-28')).toBe(1); // day before 2-week boundary
    expect(getAgeInWeeks(id, '1999-01-29')).toBe(2); // exact 2-week boundary
    expect(getAgeInWeeks(id, '2000-01-15')).toBe(52); // 365 days = 52 completed weeks
  });

  it('defaults referenceDate to today', () => {
    const days = getAgeInDays(id);
    expect(days).not.toBeNull();
    expect(getAgeInWeeks(id)).toBe(Math.floor(days! / 7));
  });

  it('returns null for invalid IDs, invalid reference dates, and future birth dates', () => {
    expect(getAgeInWeeks('invalid', '2020-01-01')).toBeNull();
    expect(getAgeInWeeks('', '2020-01-01')).toBeNull();
    expect(getAgeInWeeks(id, 'not a date')).toBeNull();
    expect(getAgeInWeeks(id, new Date(Number.NaN))).toBeNull();
    expect(getAgeInWeeks(id, '1999-01-14')).toBeNull();
  });
});
