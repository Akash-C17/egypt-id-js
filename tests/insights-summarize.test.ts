import { describe, expect, it } from 'vitest';
import { summarizeEgyptIds } from '../src/index.js';

const ref = new Date(Date.UTC(2026, 0, 15));
describe('summarizeEgyptIds', () => {
  it('aggregates gender, governorate and age stats, skipping invalid IDs', () => {
    const s = summarizeEgyptIds(
      ['29901150101234', '30508200201241', '29901150101234', 'nope'], ref);
    expect(s).toMatchObject({ total: 4, valid: 3, invalid: 1,
      byGender: { male: 2, female: 1 }, adults: 3, minors: 0, minAge: 20, maxAge: 27 });
    expect(s.byGovernorate).toEqual({ Cairo: 2, Alexandria: 1 });
    expect(s.averageAge).toBeCloseTo(24.67, 2);
  });
  it('returns null age stats for an empty or all-invalid batch', () => {
    expect(summarizeEgyptIds([], ref)).toMatchObject(
      { total: 0, valid: 0, averageAge: null, minAge: null, maxAge: null });
    expect(summarizeEgyptIds(['x'], ref).invalid).toBe(1);
  });
});
