import type { AuditLogRecord } from '@credlink/api-client';
import { ScrollText } from 'lucide-react-native';
import React from 'react';
import { api, call } from '../../src/api';
import { EmptyState, ErrorBlock, ListRow, LoadingBlock, PageHeader, Panel, Screen, StatusBadge } from '../../src/components/ui';
import { eventLabel, formatRelative } from '../../src/format';
import { colors } from '../../src/theme';
import { useAsync } from '../../src/useAsync';

export default function Activity() {
  const { data, loading, error, refreshing, refresh, reload } = useAsync(async () => {
    const res = await call(() => api.listAuditLogs({ limit: 40 }));
    return (res.data?.logs ?? []) as AuditLogRecord[];
  });

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <PageHeader title="Activity" description="Every recorded decision and outcome on your account." />
      {loading ? <LoadingBlock rows={5} /> : null}
      {error ? <ErrorBlock message={error} onRetry={reload} /> : null}
      {data && data.length === 0 ? <EmptyState icon={<ScrollText size={18} color={colors.ink500} />} title="Nothing recorded yet" description="Approvals, withdrawals and verifications will show up here." /> : null}
      {data && data.length > 0 ? (
        <Panel>
          {data.map((log, i) => (
            <ListRow
              key={log.id}
              last={i === data.length - 1}
              title={eventLabel(log.eventType)}
              meta={`${log.action} · ${formatRelative(log.timestamp)}`}
              trailing={log.outcome !== 'SUCCESS' ? <StatusBadge tone={log.outcome === 'FAILURE' ? 'danger' : 'warning'} label={log.outcome === 'FAILURE' ? 'Failed' : 'Pending'} showDot={false} /> : undefined}
            />
          ))}
        </Panel>
      ) : null}
    </Screen>
  );
}
