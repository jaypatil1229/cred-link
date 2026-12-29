'use client';

import { Skeleton } from '@/components/ui/surface';

/**
 * Renders a dashboard statistic without ever inventing a number.
 *
 * - loading  → skeleton
 * - ready    → the exact value from `GET /api/stats/dashboard`
 * - error    → an em dash plus the caller's hint
 *
 * Page-derived counts are deliberately not used as a fallback: the list endpoints
 * are capped, so a derived total would silently under-report.
 */
export function statValue(
  state: { status: 'loading' | 'ready' | 'error'; data?: number },
): React.ReactNode {
  if (state.status === 'loading') return <Skeleton className="h-7 w-12" />;
  if (state.status === 'ready' && typeof state.data === 'number') return state.data.toLocaleString();
  return '—';
}

/** Hint text that never implies a precise count when statistics are unavailable. */
export function statHint(
  state: { status: 'loading' | 'ready' | 'error' },
  readyHint: React.ReactNode,
  loadingHint = 'Loading…',
  errorHint = 'Statistics unavailable',
): React.ReactNode {
  if (state.status === 'loading') return loadingHint;
  if (state.status === 'ready') return readyHint;
  return errorHint;
}
