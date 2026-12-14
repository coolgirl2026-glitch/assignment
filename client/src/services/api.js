/**
 * One shared Axios instance for every API call.
 *
 * - baseURL "/api": same origin as the React app (Vite proxies it to Express).
 * - withCredentials: send the httpOnly auth cookie (needed if the API is ever
 *   served from a different origin; harmless on the same origin).
 * - Every response from our API looks like { success, data, pagination?, message? }.
 */
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * If the session expires (or the cookie is cleared) while the app is open,
 * any request may come back 401. We broadcast an event so AuthContext can
 * mark the user as logged out. /auth/me is excluded: a 401 there simply
 * means "not logged in" and is handled where it is called.
 */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error?.config?.url || '';
    if (error?.response?.status === 401 && !url.includes('/auth/')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(error);
  }
);

/** Field-level validation errors from the API: [{ field, message }] → { field: message } */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return Object.fromEntries(list.map((e) => [e.field, e.message]));
}

/** Turns any Axios error into a message that is safe to show to users. */
export function getErrorMessage(error) {
  if (axios.isCancel(error)) return 'Request cancelled';
  if (error?.response) {
    const { status, data } = error.response;
    if (data?.message) return data.message;
    if (status >= 500) return 'Something went wrong on our side. Please try again.';
    return `Request failed (${status})`;
  }
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  return 'Could not reach the server. Check your connection and that the API is running.';
}

export function getStatus(error) {
  return error?.response?.status;
}

export default api;
