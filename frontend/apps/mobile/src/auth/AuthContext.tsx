import type { AuthUserRecord } from '@credlink/api-client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, call, setSessionLostHandler } from '../api';
import { disablePush, enablePush } from '../push';
import { clearSession, loadSession, saveSession } from './storage';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: AuthUserRecord | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { fullName: string; email: string; password: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUserRecord | null>(null);

  const finishSignOut = useCallback(async () => {
    await clearSession();
    api.setToken(null);
    setUser(null);
    setStatus('signedOut');
  }, []);

  // 1. On app start: restore the saved session (if any).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { accessToken, refreshToken } = await loadSession();
        if (!accessToken && !refreshToken) {
          if (alive) setStatus('signedOut');
          return;
        }
        if (accessToken) api.setToken(accessToken);
        // `call` refreshes the token automatically if the saved one has expired.
        const me = await call(() => api.getMe());
        if (!alive) return;
        if (me.data?.user) {
          setUser(me.data.user);
          setStatus('signedIn');
          void enablePush(); // re-register the device token (no-op if unsupported/denied)
        } else {
          setStatus('signedOut');
        }
      } catch {
        if (alive) setStatus('signedOut');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // 2. If the session dies later (refresh token rejected), go back to login.
  useEffect(() => {
    setSessionLostHandler(() => {
      setUser(null);
      setStatus('signedOut');
    });
    return () => setSessionLostHandler(null);
  }, []);

  const startSession = useCallback(async (data: { user: AuthUserRecord; session: { access_token: string; refresh_token: string } | null }) => {
    if (!data.session) throw new Error('The server did not return a session. Please try logging in.');
    await saveSession(data.session.access_token, data.session.refresh_token);
    api.setToken(data.session.access_token);
    setUser(data.user);
    setStatus('signedIn');
    void enablePush();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email: email.trim().toLowerCase(), password });
      if (!res.data) throw new Error('Login failed');
      await startSession(res.data);
    },
    [startSession]
  );

  const register = useCallback(
    async (input: { fullName: string; email: string; password: string; phone?: string }) => {
      // The mobile app is for citizens, so the role is always CITIZEN.
      const res = await api.register({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        phone: input.phone?.trim() || undefined,
        role: 'CITIZEN',
      });
      if (!res.data) throw new Error('Registration failed');
      await startSession(res.data);
    },
    [startSession]
  );

  const logout = useCallback(async () => {
    await disablePush(); // needs the token, so do it first
    try {
      await api.logout();
    } catch {
      // Even if the server can't be reached we still sign out locally.
    }
    await finishSignOut();
  }, [finishSignOut]);

  const value = useMemo(() => ({ status, user, login, register, logout }), [status, user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
