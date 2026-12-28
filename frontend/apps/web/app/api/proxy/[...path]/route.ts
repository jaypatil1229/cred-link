import { NextRequest, NextResponse } from 'next/server';

import { backendBaseUrl, isSameOrigin, timestamp } from '@/lib/server/backend';
import {
  CSRF_COOKIE,
  REFRESH_COOKIE,
  SESSION_COOKIE,
  clearSessionCookies,
  setRefreshCookie,
  setSessionCookie,
} from '@/lib/server/session';
import { backendRefreshExchange, createRefreshCoordinator, type SessionTokens } from '@/lib/server/session-refresh';

export const dynamic = 'force-dynamic';

/**
 * Endpoints whose current backend behaviour is not safe to expose to the browser
 * until a deferred security fix is merged and verified. The refusal is enforced
 * here, server-side, so the UI gate is a courtesy and not the control.
 *
 * `consents/share-access`: on the current backend an approved consent with an
 * empty approved-claims set returns every claim on the credential (fail-open
 * selective disclosure). Blocked until `security/p0-fixes` lands.
 */
const SECURITY_BLOCKED_PATHS: Array<{ method: string; segments: string[]; code: string; reason: string }> = [
  {
    method: 'POST',
    segments: ['consents', 'share-access'],
    code: 'security_blocked',
    reason:
      'Shared-claims access is disabled until backend consent enforcement has been fixed and verified. No claim can be read through this endpoint.',
  },
];

function securityBlock(path: string[], method: string): { code: string; reason: string } | null {
  for (const blocked of SECURITY_BLOCKED_PATHS) {
    if (blocked.method !== method || blocked.segments.length !== path.length) continue;
    if (blocked.segments.every((segment, index) => segment === path[index])) {
      return { code: blocked.code, reason: blocked.reason };
    }
  }
  return null;
}

interface RefreshedSession extends SessionTokens {}

// One coordinator per server process. Concurrent proxied requests that hit an
// expired access cookie with the same refresh token share a single exchange, so
// Supabase's single-use refresh rotation cannot invalidate the other requests.
// `backendBaseUrl()` is resolved lazily so a deployment env change is honoured.
const refreshCoordinator = createRefreshCoordinator(backendRefreshExchange(() => backendBaseUrl(), fetch));

/**
 * Exchanges the HttpOnly refresh cookie for a new access token.
 * Returns null when there is no refresh cookie or Supabase rejects it.
 */
async function refreshSession(request: NextRequest): Promise<RefreshedSession | null> {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;
  return refreshCoordinator.refresh(refreshToken);
}

type RouteContext = { params: Promise<{ path: string[] }> };

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function csrfValid(request: NextRequest): boolean {
  const cookie = request.cookies.get(CSRF_COOKIE)?.value;
  const header = request.headers.get('x-csrf-token');
  return Boolean(cookie) && cookie === header;
}

/**
 * Authenticated same-origin proxy.
 *
 * The Bearer token is read from the HttpOnly cookie and attached here, so it never
 * reaches browser JavaScript. Client-supplied credentials and origin headers are
 * dropped, hop-by-hop headers are never forwarded, and cross-site mutations are
 * rejected via an Origin check plus a double-submit CSRF token.
 */
async function proxyRequest(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { success: false, error: 'Authentication required.', code: 'unauthenticated', timestamp: timestamp() },
      { status: 401 },
    );
  }

  const method = request.method.toUpperCase();
  if (MUTATING.has(method)) {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ success: false, error: 'Cross-origin request rejected.', timestamp: timestamp() }, { status: 403 });
    }
    if (!csrfValid(request)) {
      return NextResponse.json({ success: false, error: 'Invalid or missing CSRF token.', timestamp: timestamp() }, { status: 403 });
    }
  }

  const { path } = await context.params;
  const blocked = securityBlock(path.map((segment) => segment.toLowerCase()), method);
  if (blocked) {
    return NextResponse.json(
      { success: false, error: blocked.reason, code: blocked.code, timestamp: timestamp() },
      { status: 403 },
    );
  }
  const target = `${backendBaseUrl()}/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

  const headers = new Headers({ Accept: 'application/json', Authorization: `Bearer ${token}` });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text();

  let upstream: Response;
  try {
    upstream = await fetch(target, { method, headers, body, cache: 'no-store' });
  } catch {
    return NextResponse.json({ success: false, error: 'The service could not be reached.', timestamp: timestamp() }, { status: 503 });
  }

  // Expired access token: refresh once server-side and retry the same request. The
  // browser never sees a token, and a rejected refresh ends the session cleanly.
  let renewed: RefreshedSession | null = null;
  if (upstream.status === 401) {
    renewed = await refreshSession(request);
    if (renewed) {
      headers.set('Authorization', `Bearer ${renewed.accessToken}`);
      try {
        upstream = await fetch(target, { method, headers, body, cache: 'no-store' });
      } catch {
        return NextResponse.json({ success: false, error: 'The service could not be reached.', timestamp: timestamp() }, { status: 503 });
      }
    }
  }

  if (upstream.status === 401) {
    const response = NextResponse.json(
      { success: false, error: 'Your session has expired. Sign in again.', code: 'session_expired', timestamp: timestamp() },
      { status: 401 },
    );
    clearSessionCookies(response);
    return response;
  }

  if (upstream.status >= 500) {
    return NextResponse.json(
      { success: false, error: 'The service reported an error. Please try again.', timestamp: timestamp() },
      { status: upstream.status },
    );
  }

  const text = await upstream.text();
  const response = new NextResponse(text, {
    status: upstream.status,
    headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
  });

  // Persist a rotated token pair so the next request starts from the new session.
  if (renewed) {
    setSessionCookie(response, renewed.accessToken, renewed.expiresAt);
    if (renewed.refreshToken) setRefreshCookie(response, renewed.refreshToken);
  }

  return response;
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;