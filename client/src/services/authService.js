/**
 * Auth API calls. The server sets/clears the httpOnly cookie itself:
 * this code never sees or stores a token.
 */
import api from './api';

export const register = (data) => api.post('/auth/register', data).then((r) => r.data.data.user);
export const login = (data) => api.post('/auth/login', data).then((r) => r.data.data.user);
export const logout = () => api.post('/auth/logout').then((r) => r.data);
export const fetchMe = () => api.get('/auth/me').then((r) => r.data.data.user);
