/** Admin-only API calls. The server rejects them (401/403) for anyone else. */
import api from './api';

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));

export const fetchDashboard = ({ signal } = {}) => api.get('/admin/dashboard', { signal }).then((r) => r.data);
export const fetchAdminPgs = (params, { signal } = {}) => api.get('/admin/pgs', { params: clean(params), signal }).then((r) => r.data);
export const createPg = (data) => api.post('/pgs', data).then((r) => r.data.data);
export const updatePg = (id, data) => api.put(`/pgs/${id}`, data).then((r) => r.data.data);
export const deletePg = (id) => api.delete(`/pgs/${id}`).then((r) => r.data);
export const setVerification = (id, status) => api.patch(`/admin/pgs/${id}/verification`, { status }).then((r) => r.data.data);
export const setAvailability = (id, availability) => api.patch(`/admin/pgs/${id}/availability`, { availability }).then((r) => r.data.data);
