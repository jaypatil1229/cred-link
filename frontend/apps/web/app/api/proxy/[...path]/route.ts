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
import { refreshFromCookie } from '@/lib/server/refresh-from-cookie';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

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
  if (!token && !request.cookies.has(REFRESH_COOKIE)) {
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
  const isSharedAccess = method === 'POST' && path.map((segment) => segment.toLowerCase()).join('/') === 'consents/share-access';
  const target = `${backendBaseUrl()}/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

  const headers = new Headers({ Accept: 'application/json', Authorization: `Bearer ${token}` });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text();
  if (isSharedAccess) {
    // An older backend rejects the new field, so mixed deployments fail closed.
    const payload = await new Response(body).json().catch(() => null);
    if (typeof payload?.consentId !== 'string' || !payload.consentId.trim()) {
      return NextResponse.json(
        { success: false, error: 'A selected consent is required.', timestamp: timestamp() },
        { status: 400 },
      );
    }
  }

  let upstream: Response;
  try {
    upstream = token ? await fetch(target, { method, headers, body, cache: 'no-store' }) : new Response(null, { status: 401 });
  } catch {
    return NextResponse.json({ success: false, error: 'The service could not be reached.', timestamp: timestamp() }, { status: 503 });
  }

  // Expired access token: refresh once server-side and retry the same request. The
  // browser never sees a token, and a rejected refresh ends the session cleanly.
  let renewed = null;
  if (upstream.status === 401) {
    renewed = await refreshFromCookie(request);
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
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
      ...(isSharedAccess ? { 'cache-control': 'private, no-store' } : {}),
    },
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