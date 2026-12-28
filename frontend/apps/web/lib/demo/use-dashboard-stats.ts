'use client';

import { useCallback } from 'react';

import type { ApiResponse, DashboardStats } from '@/lib/types';
import { useDataClient } from '@/lib/demo/demo-provider';
import { useQuery } from '@/lib/demo/use-query';

/**
 * Exact dashboard counts for the signed-in actor.
 *
 * Overview screens must not derive totals from a paged list (the read cap is 50),
 * so this hook calls the dedicated count endpoint. When the endpoint is unavailable
 * the state is `error`, which the tiles render as "—" plus an unavailable hint
 * rather than an under-reported number. Demo mode has its own fixture-backed
 * implementation of the same method, so the preview stays visually complete.
 */
export function useDashboardStats(issuerOrgId?: string) {
  const client = useDataClient();

  const run = useCallback((): Promise<ApiResponse<DashboardStats>> => {
    if (!client.getDashboardStats) {
      return Promise.resolve({
        success: false,
        error: 'Dashboard statistics are not available in this context.',
        timestamp: new Date().toISOString(),
      });
    }
    return client.getDashboardStats(issuerOrgId);
  }, [client, issuerOrgId]);

  return useQuery(run, ['dashboard-stats', issuerOrgId ?? '']);
}

export type DashboardStatsState = ReturnType<typeof useDashboardStats>;
