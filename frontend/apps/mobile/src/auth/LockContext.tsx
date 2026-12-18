import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { APP_LOCK_GRACE_SECONDS } from '../config';
import { confirmWithBiometrics, isBiometricBusy } from '../biometric';
import { getAppLockEnabled, setAppLockEnabled } from './storage';
import { useAuth } from './AuthContext';

interface LockContextValue {
  enabled: boolean;
  locked: boolean;
  setEnabled: (value: boolean) => Promise<boolean>;
  unlock: () => Promise<boolean>;
}

const LockContext = createContext<LockContextValue | null>(null);

/**
 * App lock: when ON, opening the app (or coming back after 30 s away)
 * shows a lock screen that needs fingerprint / face / screen lock.
 */
export function LockProvider({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const [enabled, setEnabledState] = useState(false);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  // Load the saved setting once. If lock is on, start locked.
  useEffect(() => {
    (async () => {
      const on = await getAppLockEnabled();
      setEnabledState(on);
      setLocked(on);
      setReady(true);
    })();
  }, []);

  // Lock again when returning from the background after the grace period.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'background') {
        if (!isBiometricBusy()) backgroundedAt.current = Date.now();
      } else if (next === 'active') {
        const left = backgroundedAt.current;
        backgroundedAt.current = null;
        if (enabled && left && Date.now() - left > APP_LOCK_GRACE_SECONDS * 1000) {
          setLocked(true);
        }
      }
    });
    return () => sub.remove();
  }, [enabled]);

  const unlock = useCallback(async () => {
    const result = await confirmWithBiometrics('Unlock CredLink');
    if (result.ok) {
      setLocked(false);
      return true;
    }
    return false;
  }, []);

  const setEnabled = useCallback(async (value: boolean) => {
    if (value) {
      // Prove it works before turning it on, so the user can't lock themselves out.
      const result = await confirmWithBiometrics('Confirm to turn on app lock');
      if (!result.ok) return false;
    }
    await setAppLockEnabled(value);
    setEnabledState(value);
    if (!value) setLocked(false);
    return true;
  }, []);

  const value = useMemo(
    () => ({
      enabled,
      // The lock only applies to signed-in users, and only once the setting has loaded.
      locked: ready && enabled && locked && status === 'signedIn',
      setEnabled,
      unlock,
    }),
    [enabled, locked, ready, status, setEnabled, unlock]
  );
  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error('useLock must be used inside <LockProvider>');
  return ctx;
}
