import { NextRequest, NextResponse } from 'next/server';

import { backendBaseUrl, readJson, timestamp } from '@/lib/server/backend';
import { refreshFromCookie } from '@/lib/server/refresh-from-cookie';
import { REFRESH_COOKIE, SESSION_COOKIE, clearSessionCookies, setSessionCookie, setRefreshCookie } from '@/lib/server/session';
import { normalizeMembership, normalizeUser } from '@/lib/data/normalize';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/** GET /api/auth/me — resolve the current session from the HttpOnly cookie. */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token && !request.cookies.has(REFRESH_COOKIE)) {
    return NextResponse.json({ success: false, error: 'Not authenticated.', code: 'unauthenticated', timestamp: timestamp() }, { status: 401 });
  }

  const fetchProfile = (accessToken: string) => fetch(backendBaseUrl() + '/api/auth/me', {
    headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
    cache: 'no-store',
  });
  let upstream: Response;
  let renewed = null;
  try {
    upstream = token ? await fetchProfile(token) : new Response(null, { status: 401 });
    if (upstream.status === 401) {
      renewed = await refreshFromCookie(request);
      if (renewed) upstream = await fetchProfile(renewed.accessToken);
    }
  } catch {
    return NextResponse.json({ success: false, error: 'The authentication service could not be reached.', timestamp: timestamp() }, { status: 503 });
  }

  const payload = (await readJson(upstream)) as any;
  if (!upstream.ok || payload?.success !== true) {
    const response = NextResponse.json(
      upstream.status === 401
        ? { success: false, error: 'Your session has expired. Sign in again.', code: 'session_expired', timestamp: timestamp() }
        : payload?.success === false
          ? payload
          : { success: false, error: 'The session could not be resolved.', timestamp: timestamp() },
      { status: upstream.status || 500 },
    );
    if (upstream.status === 401) clearSessionCookies(response);
    return response;
  }

  const data = payload.data ?? {};
  const response = NextResponse.json({
    success: true,
    data: {
      user: normalizeUser(data.user),
      memberships: Array.isArray(data.memberships) ? data.memberships.map(normalizeMembership) : [],
    },
    timestamp: payload.timestamp ?? timestamp(),
  });
  if (renewed) {
    setSessionCookie(response, renewed.accessToken, renewed.expiresAt);
    if (renewed.refreshToken) setRefreshCookie(response, renewed.refreshToken);
  }
  return response;
}