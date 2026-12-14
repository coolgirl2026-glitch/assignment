import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService';

/**
 * Who is logged in, available to every component via useAuth().
 *
 * The login token is in an httpOnly cookie that JavaScript cannot read, so on
 * page load we ask the server "who am I?" (GET /api/auth/me). Until that
 * answer arrives, `initialising` is true and protected pages show a spinner
 * instead of wrongly redirecting to the login page.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialising, setInitialising] = useState(true);

  useEffect(() => {
    authService.fetchMe()
      .then(setUser)
      .catch(() => setUser(null)) // 401 = not logged in, which is fine
      .finally(() => setInitialising(false));
  }, []);

  // The API interceptor fires this when a request returns 401 (expired session).
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (credentials) => {
    const loggedIn = await authService.login(credentials);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (details) => {
    const created = await authService.register(details);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null); // log out locally even if the request failed
    }
  }, []);

  const value = useMemo(
    () => ({ user, initialising, isAdmin: user?.role === 'admin', login, register, logout }),
    [user, initialising, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
