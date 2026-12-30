import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY, USER_KEY } from '../api/client.js';

// Auth state for the whole app: current user + JWT, kept in localStorage so
// a page refresh does not log the user out.
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (localStorage.getItem(TOKEN_KEY) ? readStoredUser() : null));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const saveSession = useCallback((token, nextUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  // On first load, confirm the stored token is still valid.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then(({ user: freshUser }) => {
        setUser(freshUser);
        localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  // The API helper fires this event whenever the backend answers 401.
  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('bugboard:unauthorized', onUnauthorized);
    return () => window.removeEventListener('bugboard:unauthorized', onUnauthorized);
  }, [logout]);

  const login = async (email, password) => {
    const { token, user: nextUser } = await api.login({ email, password });
    saveSession(token, nextUser);
    return nextUser;
  };

  const register = async (name, email, password, role) => {
    const { token, user: nextUser } = await api.register({ name, email, password, role });
    saveSession(token, nextUser);
    return nextUser;
  };

  // One-click demo accounts (sample data) for Admin / Developer / Tester.
  const demoLogin = async (role) => {
    const { token, user: nextUser } = await api.demo(role);
    saveSession(token, nextUser);
    return nextUser;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, demoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
