import api from './api';

/** GET /api/favourites → [{ _id, createdAt, pg }] */
export const fetchFavourites = ({ signal } = {}) => api.get('/favourites', { signal }).then((r) => r.data);
export const addFavourite = (pgId) => api.post('/favourites', { pgId }).then((r) => r.data.data);
export const removeFavourite = (pgId) => api.delete(`/favourites/${encodeURIComponent(pgId)}`).then((r) => r.data);
