/**
 * PG listing API calls. Components never build URLs themselves; they call
 * these functions, so if an endpoint changes there is one place to update.
 */
import api from './api';

/** Removes empty values so the URL stays clean: { q: '', page: 1 } → { page: 1 } */
function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v])
  );
}

/** GET /api/pgs → { data: PG[], pagination } */
export async function fetchPgs(params, { signal } = {}) {
  const res = await api.get('/pgs', { params: cleanParams(params), signal });
  return res.data;
}

/** GET /api/pgs/:id → { data: PG } */
export async function fetchPg(id, { signal } = {}) {
  const res = await api.get(`/pgs/${encodeURIComponent(id)}`, { signal });
  return res.data;
}
