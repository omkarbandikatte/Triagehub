import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True until we know whether a stored token is still valid, so protected
  // pages don't flash the login screen on refresh.
  const [checking, setChecking] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then((res) => setUser(res.data.user))
      .catch(logout)
      .finally(() => setChecking(false));
  }, [logout]);

  // The API client fires this on any 401 (expired or revoked token).
  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const handleAuth = (res) => {
    tokenStore.set(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const value = useMemo(
    () => ({
      user,
      checking,
      isAdmin: user?.role === 'admin',
      login: (creds) => authApi.login(creds).then(handleAuth),
      register: (data) => authApi.register(data).then(handleAuth),
      logout,
    }),
    [user, checking, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
