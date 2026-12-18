import { ApiClientError, CredLinkApiClient } from '@credlink/api-client';
import { resolveApiUrl } from './config';
import { clearSession, loadSession, saveSession } from './auth/storage';

/**
 * ONE shared API client for the whole app. This is the same class the web app uses
 * (packages/api-client), so every endpoint, type and error message stays identical.
 */
// Fail quickly on a phone that cannot reach the dev machine instead of leaving
// login/register actions spinning until the platform's much longer network timeout.
const apiBaseUrl = resolveApiUrl();
if (__DEV__) {
  console.info(`[CredLink] Mobile backend API: ${apiBaseUrl}`);
}
export const api = new CredLinkApiClient(apiBaseUrl, 15_000);

let onSessionLost: (() => void) | null = null;

/** The auth provider registers a callback so a dead session sends the user to login. */
export function setSessionLostHandler(handler: (() => void) | null): void {
  onSessionLost = handler;
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Gets a new access token using the stored refresh token.
 * If many requests fail at once, they all share ONE refresh call
 * (Supabase refresh tokens are single-use, so parallel refreshes would break each other).
 */
export function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const { refreshToken } = await loadSession();
        if (!refreshToken) return false;
        const res = await api.refreshSession(refreshToken);
        const session = res.data?.session;
        if (!session) return false;
        await saveSession(session.access_token, session.refresh_token);
        api.setToken(session.access_token);
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/**
 * Wrap every call that needs a logged-in user:
 *   const res = await call(() => api.listCredentials());
 * If the server says "401 token expired", refresh once and retry.
 * If refreshing fails, the session is over and the user returns to the login screen.
 * (Do NOT use this for login itself: a wrong password is also a 401.)
 */
export async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiClientError && err.statusCode === 401) {
      const ok = await refreshAccessToken();
      if (ok) return fn();
      await clearSession();
      api.setToken(null);
      onSessionLost?.();
    }
    throw err;
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
