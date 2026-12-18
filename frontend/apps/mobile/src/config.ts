/**
 * Where the CredLink backend lives.
 *
 * Set EXPO_PUBLIC_API_URL in apps/mobile/.env for every build. Expo's host URI
 * serves Metro (the JavaScript bundle), and is not necessarily the backend—
 * especially when Expo is started with a tunnel.
 */
export function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();

  throw new Error(
    'EXPO_PUBLIC_API_URL is missing. Set the backend URL in apps/mobile/.env, then stop and restart Expo with --clear. Expo tunnel addresses are for the app bundle, not the backend.'
  );
}

/** Seconds the app may stay in the background before it asks for fingerprint again. */
export const APP_LOCK_GRACE_SECONDS = 30;
