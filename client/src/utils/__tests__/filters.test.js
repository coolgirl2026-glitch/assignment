import { describe, expect, test } from 'vitest';
import {
  EMPTY_FILTERS, apiParamsFromFilters, budgetToRange, countActiveFilters,
  filtersFromSearchParams, searchParamsFromFilters, validateRent,
} from '../filters';

describe('URL ⇄ filters', () => {
  test('reads lists (comma-separated or repeated) and text values from the URL', () => {
    const f = filtersFromSearchParams(new URLSearchParams('locality=Adyar,Velachery&facilities=wifi&facilities=ac&maxRent=9000&q=metro'));
    expect(f.locality).toEqual(['Adyar', 'Velachery']);
    expect(f.facilities).toEqual(['wifi', 'ac']);
    expect(f.maxRent).toBe('9000');
    expect(f.q).toBe('metro');
    expect(f.sharingType).toEqual([]);
  });

  test('round-trips: filters → URL → filters gives the same filters', () => {
    const filters = { ...EMPTY_FILTERS, locality: ['T. Nagar'], sharingType: ['double'], minRent: '5000', food: 'true', sort: 'rent_asc', page: '3' };
    const again = filtersFromSearchParams(searchParamsFromFilters(filters));
    expect(again).toEqual(filters);
  });

  test('leaves empty values and page=1 out of the URL', () => {
    const params = searchParamsFromFilters({ ...EMPTY_FILTERS, q: '  ', page: '1', maxRent: '8000' });
    expect(params.toString()).toBe('maxRent=8000');
  });
});

describe('apiParamsFromFilters', () => {
  test('defaults to "newest", or "relevance" when searching', () => {
    expect(apiParamsFromFilters(EMPTY_FILTERS, 12)).toMatchObject({ sort: 'newest', page: 1, limit: 12 });
    expect(apiParamsFromFilters({ ...EMPTY_FILTERS, q: 'metro' }, 12).sort).toBe('relevance');
    expect(apiParamsFromFilters({ ...EMPTY_FILTERS, q: 'metro', sort: 'rent_asc' }, 12).sort).toBe('rent_asc');
  });
});

describe('countActiveFilters', () => {
  test('counts each selected option; search, sort and page do not count', () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(countActiveFilters({ ...EMPTY_FILTERS, locality: ['Adyar', 'Guindy'], minRent: '1', food: 'true', q: 'x', sort: 'rent_asc', page: '2' })).toBe(4);
  });
});

describe('budgetToRange', () => {
  test('unknown budget → no limits', () => {
    expect(budgetToRange('nope')).toEqual({ minRent: '', maxRent: '' });
  });
});

describe('validateRent', () => {
  test.each([
    ['', '', null],
    ['5000', '9000', null],
    ['9000', '5000', 'Minimum rent is higher than maximum'],
    ['5.5', '', 'Enter rent as a whole number'],
    ['-1', '', 'Enter rent as a whole number'],
    ['', '200000', 'Rent cannot exceed ₹1,00,000'],
  ])('min=%j max=%j → %j', (min, max, expected) => {
    expect(validateRent(min, max)).toBe(expected);
  });
});
