import { describe, expect, it } from 'vitest';
import { validateEgyptIdDetailed } from '../src/index.js';

const ref = new Date(Date.UTC(2026, 0, 15));
describe('validateEgyptIdDetailed', () => {
  it('accepts a valid ID and returns parsed info', () => {
    const r = validateEgyptIdDetailed('29901150101234', ref);
    expect(r.valid).toBe(true); expect(r.errors).toEqual([]);
    expect(r.info?.governorateEn).toBe('Cairo');
  });
  it('reports stable codes instead of throwing', () => {
    expect(validateEgyptIdDetailed('', ref).errors[0]?.code).toBe('empty');
    expect(validateEgyptIdDetailed('2990115010123a', ref).errors[0]?.code).toBe('non-digit');
    expect(validateEgyptIdDetailed('2990115', ref).errors[0]?.code).toBe('invalid-length');
    expect(validateEgyptIdDetailed('49901150101234', ref).errors.map(e => e.code)).toContain('invalid-century');
    expect(validateEgyptIdDetailed('29902300101234', ref).errors.map(e => e.code)).toContain('invalid-date');
    expect(validateEgyptIdDetailed('29901159901234', ref).errors.map(e => e.code)).toContain('unknown-governorate');
  });
  it('collects multiple problems and flags future births', () => {
    const multi = validateEgyptIdDetailed('29902309901234', ref);
    expect(multi.errors.map(e => e.code)).toEqual(expect.arrayContaining(['invalid-date', 'unknown-governorate']));
    expect(validateEgyptIdDetailed('32612310101234', ref).errors.map(e => e.code)).toContain('future-date');
  });
  it('normalizes Eastern Arabic digits before validating', () => {
    expect(validateEgyptIdDetailed('٢٩٩٠١١٥٠١٠١٢٣٤', ref).valid).toBe(true);
  });
});
