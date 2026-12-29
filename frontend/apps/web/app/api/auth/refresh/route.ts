import { NextRequest, NextResponse } from 'next/server';

import { backendBaseUrl, isSameOrigin, readJson, timestamp } from '@/lib/server/backend';
import { REFRESH_COOKIE, clearSessionCookies, setRefreshCookie, setSessionCookie } from '@/lib/server/session';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

interface RefreshPayload {
  success?: boolean;
  data?: {
    session?: {
      access_token?: string;
      refresh_token?: string;
      expires_at?: number;
    } | null;
  };
}

/**
 * POST /api/auth/refresh — exchange the HttpOnly refresh cookie for a new access token.
 *
 * The browser never sees either token. Supabase rotates refresh tokens, so the new
 * refresh token is written back whenever the backend returns one.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Cross-origin request rejected.', timestamp: timestamp() }, { status: 403 });
  }

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    const response = NextResponse.json(
      { success: false, error: 'No session to refresh.', code: 'unauthenticated', timestamp: timestamp() },
      { status: 401 },
    );
    clearSessionCookies(response);
    return response;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${backendBaseUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ success: false, error: 'The authentication service could not be reached.', timestamp: timestamp() }, { status: 503 });
  }

  const payload = (await readJson(upstream)) as RefreshPayload | null;
  const session = payload?.data?.session;

  if (!upstream.ok || !session?.access_token) {
    const response = NextResponse.json(
      { success: false, error: 'Your session has expired. Sign in again.', code: 'session_expired', timestamp: timestamp() },
      { status: 401 },
    );
    clearSessionCookies(response);
    return response;
  }

  const response = NextResponse.json({ success: true, timestamp: timestamp() });
  setSessionCookie(response, session.access_token, session.expires_at);
  if (session.refresh_token) setRefreshCookie(response, session.refresh_token);
  return response;
}
