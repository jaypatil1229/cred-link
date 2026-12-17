import type { CredentialRecord } from '@credlink/api-client';
import { router } from 'expo-router';
import { BadgeCheck } from 'lucide-react-native';
import React from 'react';
import { api, call } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { DomainIcon } from '../../../src/components/Domain';
import { EmptyState, ErrorBlock, ListRow, LoadingBlock, PageHeader, Panel, Screen, StatusBadge } from '../../../src/components/ui';
import { credentialStatusLabel, credentialStatusTone, formatDate } from '../../../src/format';
import { colors } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';

export default function Credentials() {
  const { user } = useAuth();
  const { data, loading, error, refreshing, refresh, reload } = useAsync(async () => {
    const res = await call(() => api.listCredentials({ limit: 50 }));
    return ((res.data?.credentials ?? []) as CredentialRecord[]).filter((c) => c.subjectId === user?.id);
  });

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHeader title="Credentials" description="Records held for you. Each one is signed by the institution named on it." />
      {loading ? <LoadingBlock rows={4} /> : null}
      {error ? <ErrorBlock message={error} onRetry={reload} /> : null}
      {data && data.length === 0 ? (
        <EmptyState icon={<BadgeCheck size={18} color={colors.ink500} />} title="No records yet" description="When a college, employer, bank or hospital issues you a record, it will appear here." />
      ) : null}
      {data && data.length > 0 ? (
        <Panel>
          {data.map((c, i) => (
            <ListRow
              key={c.id}
              last={i === data.length - 1}
              leading={<DomainIcon domain={c.domain} />}
              title={c.title}
              meta={`${c.issuer?.name ?? 'Unknown issuer'} · issued ${formatDate(c.issuanceDate)}`}
              trailing={<StatusBadge tone={credentialStatusTone[c.status]} label={credentialStatusLabel[c.status]} showDot={false} />}
              onPress={() => router.push(`/credential/${c.id}`)}
            />
          ))}
        </Panel>
      ) : null}
    </Screen>
  );
}
