import * as SecureStore from 'expo-secure-store';

/**
 * Everything sensitive lives in the device's secure storage
 * (iOS Keychain / Android Keystore), never in plain AsyncStorage.
 *
 * Tokens are stored under separate keys because iOS Keychain values
 * are happiest when they are small.
 */
const KEYS = {
  access: 'credlink_access_token',
  refresh: 'credlink_refresh_token',
  appLock: 'credlink_app_lock',
  pushToken: 'credlink_push_token',
} as const;

const OPTIONS: SecureStore.SecureStoreOptions = {
  // Not copied to a new phone via backup, and not readable before the first unlock after boot.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export interface StoredSession {
  accessToken: string | null;
  refreshToken: string | null;
}

export async function loadSession(): Promise<StoredSession> {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(KEYS.access, OPTIONS),
    SecureStore.getItemAsync(KEYS.refresh, OPTIONS),
  ]);
  return { accessToken, refreshToken };
}

export async function saveSession(accessToken: string, refreshToken: string): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(KEYS.access, accessToken, OPTIONS),
    SecureStore.setItemAsync(KEYS.refresh, refreshToken, OPTIONS),
  ]);
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.access, OPTIONS),
    SecureStore.deleteItemAsync(KEYS.refresh, OPTIONS),
  ]);
}

export async function getAppLockEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEYS.appLock, OPTIONS)) === '1';
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(KEYS.appLock, enabled ? '1' : '0', OPTIONS);
}

export async function getStoredPushToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.pushToken, OPTIONS);
}

export async function setStoredPushToken(token: string | null): Promise<void> {
  if (token) await SecureStore.setItemAsync(KEYS.pushToken, token, OPTIONS);
  else await SecureStore.deleteItemAsync(KEYS.pushToken, OPTIONS);
}
