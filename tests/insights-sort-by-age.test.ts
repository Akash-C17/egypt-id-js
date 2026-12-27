import { describe, expect, it } from 'vitest';
import { compareEgyptIdAge, sortEgyptIdsByAge } from '../src/index.js';

const ref = new Date(Date.UTC(2026, 0, 15));
const older = '29901150101234';   // 1999
const younger = '30508200201241'; // 2005
describe('sortEgyptIdsByAge / compareEgyptIdAge', () => {
  it('sorts oldest-first by default and youngest-first on request', () => {
    expect(sortEgyptIdsByAge([younger, older], ref)).toEqual([older, younger]);
    expect(sortEgyptIdsByAge([older, younger], ref, 'youngest-first'))
      .toEqual([younger, older]);
  });
  it('keeps invalid entries last, stable, without mutating the input', () => {
    const input = ['bad', younger, older];
    expect(sortEgyptIdsByAge(input, ref)).toEqual([older, younger, 'bad']);
    expect(input).toEqual(['bad', younger, older]);
  });
  it('compares ages with invalid IDs last', () => {
    expect(compareEgyptIdAge(older, younger, ref)).toBeLessThan(0);
    expect(compareEgyptIdAge(younger, older, ref)).toBeGreaterThan(0);
    expect(compareEgyptIdAge(older, older, ref)).toBe(0);
    expect(compareEgyptIdAge('bad', older, ref)).toBeGreaterThan(0);
  });
});
