import type { ConsentRecord } from '@credlink/api-client';
import { router } from 'expo-router';
import { Inbox } from 'lucide-react-native';
import React, { useState } from 'react';
import { api, call } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { DomainIcon } from '../../../src/components/Domain';
import { EmptyState, ErrorBlock, ListRow, LoadingBlock, PageHeader, Panel, Screen, SegmentTabs, StatusBadge } from '../../../src/components/ui';
import { consentStatusLabel, consentStatusTone, formatRelative } from '../../../src/format';
import { colors } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';

type Tab = 'pending' | 'active' | 'history';

export default function Requests() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('pending');

  const { data, loading, error, refreshing, refresh, reload } = useAsync(async () => {
    const res = await call(() => api.listConsents({ limit: 50 }));
    return ((res.data?.consents ?? []) as ConsentRecord[]).filter((c) => c.citizenId === user?.id);
  });

  const groups: Record<Tab, ConsentRecord[]> = {
    pending: (data ?? []).filter((c) => c.status === 'PENDING'),
    active: (data ?? []).filter((c) => c.status === 'APPROVED'),
    history: (data ?? []).filter((c) => !['PENDING', 'APPROVED'].includes(c.status)),
  };
  const list = groups[tab];

  const empty = {
    pending: { title: 'No requests are waiting on you', description: 'When an organization asks to see your records, the request appears here.' },
    active: { title: 'You are not sharing anything', description: 'Approved requests appear here so you can withdraw them at any time.' },
    history: { title: 'No past requests', description: 'Declined, withdrawn and used requests are kept here.' },
  }[tab];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHeader title="Requests" description="Requests, decisions and verification results." />
      <SegmentTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'pending', label: 'Awaiting you', count: groups.pending.length },
          { key: 'active', label: 'Shared', count: groups.active.length },
          { key: 'history', label: 'History' },
        ]}
      />

      {loading ? <LoadingBlock rows={4} /> : null}
      {error ? <ErrorBlock message={error} onRetry={reload} /> : null}

      {data && list.length === 0 ? <EmptyState icon={<Inbox size={18} color={colors.ink500} />} title={empty.title} description={empty.description} /> : null}

      {list.length > 0 ? (
        <Panel>
          {list.map((c, i) => (
            <ListRow
              key={c.id}
              last={i === list.length - 1}
              leading={<DomainIcon domain={c.domain} />}
              title={c.requestingOrg?.name ?? 'Unknown requester'}
              meta={`${c.purpose} · asked ${formatRelative(c.createdAt)}`}
              trailing={<StatusBadge tone={consentStatusTone[c.status]} label={consentStatusLabel[c.status]} showDot={false} />}
              onPress={() => router.push(`/request/${c.id}`)}
            />
          ))}
        </Panel>
      ) : null}
    </Screen>
  );
}
