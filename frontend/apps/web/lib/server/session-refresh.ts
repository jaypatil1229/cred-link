/**
 * Session refresh coordination for the same-origin proxy.
 *
 * The Supabase refresh token is single-use: each successful exchange rotates it
 * and invalidates the previous value. When several proxied requests hit an
 * expired access cookie at the same time, they must NOT each exchange the same
 * refresh token — the first would rotate it and the rest would fail.
 *
 * This module keeps that logic free of Next.js types so it can be unit tested:
 * an `exchange` function is injected, and:
 *
 *  - concurrent callers for the same refresh token share one in-flight promise
 *    (single-flight), and
 *  - a successful rotation is remembered briefly, so a request that arrives
 *    moments later carrying the just-consumed refresh token (its response had
 *    not yet been received by the browser) receives the same rotated tokens
 *    instead of a spurious session expiry.
 *
 * It makes no assumption that proxy requests execute sequentially.
 */

export interface SessionTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number | null;
}

export type RefreshExchange = (refreshToken: string) => Promise<SessionTokens | null>;

export interface RefreshCoordinatorOptions {
  /** How long a successful rotation is remembered for its old token. Default 30s. */
  rotationTtlMs?: number;
  /** Injectable clock for tests. */
  now?: () => number;
}

export interface RefreshCoordinator {
  /** Coalesces concurrent exchanges of the same refresh token into one call. */
  refresh(refreshToken: string): Promise<SessionTokens | null>;
}

export function createRefreshCoordinator(
  exchange: RefreshExchange,
  options: RefreshCoordinatorOptions = {},
): RefreshCoordinator {
  const rotationTtlMs = options.rotationTtlMs ?? 30_000;
  const now = options.now ?? (() => Date.now());
  const inFlight = new Map<string, Promise<SessionTokens | null>>();
  const recentRotations = new Map<string, { tokens: SessionTokens; expiresAt: number }>();

  function remembered(refreshToken: string): SessionTokens | null {
    const entry = recentRotations.get(refreshToken);
    if (!entry) return null;
    if (now() > entry.expiresAt) {
      recentRotations.delete(refreshToken);
      return null;
    }
    return entry.tokens;
  }

  function pruneExpired(): void {
    const at = now();
    for (const [key, entry] of recentRotations) {
      if (at > entry.expiresAt) recentRotations.delete(key);
    }
  }

  return {
    refresh(refreshToken: string): Promise<SessionTokens | null> {
      // A request that arrives just after a rotation with the old token reuses
      // the already-issued rotated session instead of failing.
      const cached = remembered(refreshToken);
      if (cached) return Promise.resolve(cached);

      const existing = inFlight.get(refreshToken);
      if (existing) return existing;

      const attempt = Promise.resolve()
        .then(() => exchange(refreshToken))
        .then((tokens) => {
          if (tokens) {
            pruneExpired();
            recentRotations.set(refreshToken, { tokens, expiresAt: now() + rotationTtlMs });
          }
          return tokens;
        })
        .catch(() => null)
        .finally(() => {
          if (inFlight.get(refreshToken) === attempt) inFlight.delete(refreshToken);
        });

      inFlight.set(refreshToken, attempt);
      return attempt;
    },
  };
}

/**
 * Builds the exchange function around the backend `/api/auth/refresh` endpoint.
 * `baseUrl` may be a fixed string or a getter so the deployment environment can
 * resolve lazily. Returns null on any failure (missing token, rejected refresh,
 * network error).
 */
export function backendRefreshExchange(
  baseUrl: string | (() => string),
  fetchImpl: typeof fetch,
): RefreshExchange {
  return async (refreshToken: string): Promise<SessionTokens | null> => {
    try {
      const base = typeof baseUrl === 'function' ? baseUrl() : baseUrl;
      const upstream = await fetchImpl(`${base}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
      });
      const payload = (await upstream.json().catch(() => null)) as any;
      const session = payload?.data?.session;
      if (!upstream.ok || !session?.access_token) return null;
      return {
        accessToken: session.access_token,
        refreshToken: session.refresh_token ?? null,
        expiresAt: typeof session.expires_at === 'number' ? session.expires_at : null,
      };
    } catch {
      return null;
    }
  };
}
