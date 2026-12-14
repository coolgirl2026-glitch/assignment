/**
 * The listings page keeps ALL filter state in the URL, e.g.
 *   /pgs?locality=Adyar,Velachery&maxRent=9000&facilities=wifi&sort=rent_asc&page=2
 * so a search can be bookmarked or shared, and Back/Forward work as expected.
 *
 * These helpers convert between URLSearchParams and a plain filters object.
 */
import { BUDGETS } from './constants';

const LIST_KEYS = ['locality', 'sharingType', 'facilities'];
const TEXT_KEYS = ['q', 'minRent', 'maxRent', 'food', 'available', 'sort', 'page'];

export const EMPTY_FILTERS = {
  q: '', locality: [], sharingType: [], facilities: [], minRent: '', maxRent: '',
  food: '', available: '', sort: '', page: '',
};

export function filtersFromSearchParams(searchParams) {
  const filters = { ...EMPTY_FILTERS };
  LIST_KEYS.forEach((key) => {
    filters[key] = searchParams.getAll(key).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
  });
  TEXT_KEYS.forEach((key) => {
    filters[key] = searchParams.get(key) || '';
  });
  return filters;
}

export function searchParamsFromFilters(filters) {
  const params = new URLSearchParams();
  LIST_KEYS.forEach((key) => {
    if (filters[key]?.length) params.set(key, filters[key].join(','));
  });
  TEXT_KEYS.forEach((key) => {
    const value = filters[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') params.set(key, String(value).trim());
  });
  if (params.get('page') === '1') params.delete('page');
  return params;
}

/** Filters → API query params (only what the backend understands). */
export function apiParamsFromFilters(filters, limit) {
  return {
    q: filters.q,
    locality: filters.locality,
    sharingType: filters.sharingType,
    facilities: filters.facilities,
    minRent: filters.minRent,
    maxRent: filters.maxRent,
    food: filters.food,
    available: filters.available,
    sort: filters.sort || (filters.q ? 'relevance' : 'newest'),
    page: filters.page || 1,
    limit,
  };
}

/** Number of active filters (for the "Filters (3)" badge). Search, sort and page don't count. */
export function countActiveFilters(f) {
  return f.locality.length + f.sharingType.length + f.facilities.length
    + (f.minRent ? 1 : 0) + (f.maxRent ? 1 : 0) + (f.food ? 1 : 0) + (f.available ? 1 : 0);
}

/** Home page budget option → { minRent, maxRent } */
export function budgetToRange(budgetValue) {
  const budget = BUDGETS.find((b) => b.value === budgetValue);
  return { minRent: budget?.min ?? '', maxRent: budget?.max ?? '' };
}

/** Client-side check matching the server rules, so users get instant feedback. */
export function validateRent(minRent, maxRent) {
  const isWhole = (v) => v === '' || /^\d+$/.test(String(v));
  if (!isWhole(minRent) || !isWhole(maxRent)) return 'Enter rent as a whole number';
  if (Number(maxRent) > 100000 || Number(minRent) > 100000) return 'Rent cannot exceed ₹1,00,000';
  if (minRent !== '' && maxRent !== '' && Number(minRent) > Number(maxRent)) return 'Minimum rent is higher than maximum';
  return null;
}
