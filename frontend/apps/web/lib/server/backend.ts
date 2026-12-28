/**
 * Server-side helpers for talking to the CredLink backend.
 *
 * These are only ever imported from route handlers. The backend base URL is a
 * server-side variable so it is never exposed to the browser bundle.
 */

export function backendBaseUrl(): string {
  const raw = process.env.BACKEND_URL?.trim();
  if (!raw) {
    throw new Error('BACKEND_URL is required. Set it in frontend-v2/.env.local and the Vercel project environment.');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('BACKEND_URL must be an absolute HTTP or HTTPS URL.');
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new Error('BACKEND_URL must be an HTTP(S) backend origin without credentials, path, query, or fragment.');
  }

  return url.origin;
}

export async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function timestamp(): string {
  return new Date().toISOString();
}

/** Reject cross-origin browser submissions before they touch the backend. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
