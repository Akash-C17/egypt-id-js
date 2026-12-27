import { describe, expect, it } from 'vitest';
import { findDuplicateEgyptIds } from '../src/index.js';

describe('findDuplicateEgyptIds', () => {
  it('catches duplicates across digit systems and separators', () => {
    const dupes = findDuplicateEgyptIds([
      '29901150101234', '30508200201241', '٢٩٩٠١١٥٠١٠١٢٣٤', '299 0115 0101234', 'bad']);
    expect(dupes).toEqual([{ id: '29901150101234', count: 3, indexes: [0, 2, 3] }]);
  });
  it('returns an empty list when everything is unique', () => {
    expect(findDuplicateEgyptIds(['29901150101234', '30508200201241'])).toEqual([]);
    expect(findDuplicateEgyptIds([])).toEqual([]);
  });
});
