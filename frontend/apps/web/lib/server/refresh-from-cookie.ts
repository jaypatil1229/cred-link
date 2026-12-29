import type { NextRequest } from 'next/server';
import { backendBaseUrl } from './backend';
import { REFRESH_COOKIE } from './session';
import { backendRefreshExchange, createRefreshCoordinator } from './session-refresh';

// Shared within a server instance. Separate instances have separate coordinators.
const coordinator = createRefreshCoordinator(backendRefreshExchange(backendBaseUrl, fetch));

export function refreshFromCookie(request: NextRequest) {
  const token = request.cookies.get(REFRESH_COOKIE)?.value;
  return token ? coordinator.refresh(token) : Promise.resolve(null);
}
