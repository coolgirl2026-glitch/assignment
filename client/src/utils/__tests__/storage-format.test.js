import { beforeEach, describe, expect, test } from 'vitest';
import { readIds, writeIds } from '../storage';
import { daysAgoLabel, formatDate, formatRupees } from '../format';

// A tiny in-memory localStorage so these tests run in Node without a browser.
beforeEach(() => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
});

const ID_A = 'a'.repeat(24);
const ID_B = '0123456789abcdef01234567';

describe('readIds / writeIds', () => {
  test('round-trips a list of ids', () => {
    writeIds('k', [ID_A, ID_B]);
    expect(readIds('k')).toEqual([ID_A, ID_B]);
  });

  test('ignores garbage, duplicates and non-ids (localStorage can be edited by hand)', () => {
    localStorage.setItem('k', JSON.stringify([ID_A, ID_A, 'x', 42, { $ne: 1 }, ID_B]));
    expect(readIds('k')).toEqual([ID_A, ID_B]);
    localStorage.setItem('k', '{not json');
    expect(readIds('k')).toEqual([]);
    localStorage.setItem('k', '{"a":1}');
    expect(readIds('k')).toEqual([]);
  });

  test('caps the list length', () => {
    const many = Array.from({ length: 60 }, (_, i) => i.toString(16).padStart(24, '0'));
    writeIds('k', many);
    expect(readIds('k', 3)).toHaveLength(3);
  });

  test('does not crash when storage is unavailable (e.g. private mode)', () => {
    globalThis.localStorage = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(readIds('k')).toEqual([]);
    expect(() => writeIds('k', [ID_A])).not.toThrow();
  });
});

describe('format helpers', () => {
  test('formatRupees uses Indian digit grouping', () => {
    expect(formatRupees(8500)).toBe('₹8,500');
    expect(formatRupees(100000)).toBe('₹1,00,000');
    expect(formatRupees(undefined)).toBe('—');
  });

  test('formatDate handles bad input', () => {
    expect(formatDate('2026-12-01T10:00:00Z')).toBe('1 Dec 2026');
    expect(formatDate('nonsense')).toBe('—');
    expect(formatDate(null)).toBe('—');
  });

  test.each([
    [0, 'today'], [1, 'yesterday'], [12, '12 days ago'], [45, '1 month ago'],
    [75, '2 months ago'], [360, '11 months ago'], [364, '11 months ago'], [365, '1 year ago'], [800, '2 years ago'],
  ])('daysAgoLabel(%i) → %j', (days, expected) => {
    expect(daysAgoLabel(days)).toBe(expected);
  });
});
