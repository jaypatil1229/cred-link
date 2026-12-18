import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, call } from './api';
import { useAuth } from './auth/AuthContext';

const listeners = new Set<() => void>();

/** Call after approving/denying a request so the tab badge updates immediately. */
export function notifyRequestsChanged(): void {
  listeners.forEach((fn) => fn());
}

/** Number of requests waiting for the citizen's answer (shown as a badge on the Requests tab). */
export function usePendingCount(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await call(() => api.listConsents({ status: 'PENDING', limit: 50 }));
      const mine = (res.data?.consents ?? []) as Array<{ citizenId?: string }>;
      setCount(mine.filter((c) => !c.citizenId || c.citizenId === user.id).length);
    } catch {
      // A badge is not worth an error message.
    }
  }, [user]);

  useEffect(() => {
    void load();
    listeners.add(load);
    const appSub = AppState.addEventListener('change', (s) => s === 'active' && void load());
    const pushSub = Notifications.addNotificationReceivedListener(() => void load());
    // Push is the fast path, not the only path: also check every minute while the app is open.
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void load();
    }, 60_000);
    return () => {
      clearInterval(timer);
      listeners.delete(load);
      appSub.remove();
      pushSub.remove();
    };
  }, [load]);

  return count;
}
