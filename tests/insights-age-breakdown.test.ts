import { describe, expect, it } from 'vitest';
import { getAgeBreakdown } from '../src/index.js';

describe('getAgeBreakdown', () => {
  it('splits exact age into years, months and days', () => {
    // born 1999-01-15, reference 2026-03-20
    expect(getAgeBreakdown('29901150101234', new Date(Date.UTC(2026, 2, 20))))
      .toEqual({ years: 27, months: 2, days: 5, totalDays: 9926 });
  });
  it('borrows days from the previous month and months from the year', () => {
    // born 1999-01-15, reference 2026-01-10 -> 26y 11m 26d
    const r = getAgeBreakdown('29901150101234', new Date(Date.UTC(2026, 0, 10)));
    expect(r).toMatchObject({ years: 26, months: 11, days: 26 });
  });
  it('is zero on the birth date and null for invalid input', () => {
    expect(getAgeBreakdown('32601010101234', new Date(Date.UTC(2026, 0, 1))))
      .toEqual({ years: 0, months: 0, days: 0, totalDays: 0 });
    expect(getAgeBreakdown('invalid')).toBeNull();
    expect(getAgeBreakdown('32601010101234', new Date(Date.UTC(2025, 0, 1)))).toBeNull();
  });
});
