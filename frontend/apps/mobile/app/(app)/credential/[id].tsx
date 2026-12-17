import type { ConsentRecord } from '@credlink/api-client';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, QrCode } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { api, call } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { CredentialArtifact } from '../../../src/components/CredentialArtifact';
import { DomainMark } from '../../../src/components/Domain';
import { Banner, Button, DefinitionRow, EmptyState, ErrorBlock, ListRow, LoadingBlock, PageHeader, Panel, PanelHeader, Screen, StatusBadge, T, Timeline, TimelineItem } from '../../../src/components/ui';
import {
  claimsToEntries,
  consentStatusLabel,
  consentStatusTone,
  credentialStatusLabel,
  credentialStatusTone,
  formatDate,
  formatDateTime,
  institutionKind,
  truncateId,
} from '../../../src/format';
import { colors } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';

export default function CredentialDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const { data, loading, error, reload } = useAsync(async () => {
    const [creds, consents] = await Promise.all([call(() => api.listCredentials({ limit: 50 })), call(() => api.listConsents({ limit: 50 }))]);
    const record = creds.data?.credentials.find((c) => c.id === id) ?? null;
    const related = ((consents.data?.consents ?? []) as ConsentRecord[]).filter((c) => c.credentialId === id && c.citizenId === user?.id);
    return { record, related };
  });

  const record = data?.record ?? null;
  const entries = useMemo(() => claimsToEntries(record?.claims), [record]);

  const timeline: TimelineItem[] = useMemo(() => {
    if (!record) return [];
    const items: TimelineItem[] = [
      {
        id: 'issued',
        title: 'Credential issued and signed',
        meta: formatDateTime(record.issuanceDate),
        tone: 'brand',
        body: `Signed by ${record.issuer?.name ?? 'the issuer'}.`,
      },
    ];
    for (const c of data?.related ?? []) {
      const org = c.requestingOrg?.name ?? 'a requester';
      items.push({
        id: c.id,
        title:
          c.status === 'APPROVED' ? `Sharing approved with ${org}` : c.status === 'PENDING' ? `Requested by ${org}` : c.status === 'DENIED' ? `Declined for ${org}` : c.status === 'REVOKED' ? `Approval withdrawn from ${org}` : `Used or expired for ${org}`,
        meta: formatDateTime(c.updatedAt ?? c.createdAt),
        tone: c.status === 'APPROVED' ? 'positive' : c.status === 'PENDING' ? 'warning' : c.status === 'REVOKED' ? 'danger' : 'neutral',
        body: `${c.purpose} · ${c.approvedClaims.length} of ${c.requestedClaims.length} claims`,
      });
    }
    if (record.status === 'REVOKED') {
      items.push({ id: 'revoked', title: 'Credential revoked', meta: record.revokedAt ? formatDateTime(record.revokedAt) : undefined, tone: 'danger', body: record.revocationReason ?? 'No reason was recorded.' });
    }
    return items;
  }, [record, data?.related]);

  if (loading) return <Screen edges={[]}><LoadingBlock rows={5} /></Screen>;
  if (error) return <Screen edges={[]}><ErrorBlock message={error} onRetry={reload} /></Screen>;
  if (!record) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={<Ban size={18} color={colors.ink500} />} title="Record not available" description="This record does not exist, or it is outside what you can see." />
      </Screen>
    );
  }

  const award = record.title;
  const field = record.credentialType;
  const canShare = record.status === 'VALID';

  return (
    <Screen edges={[]}>
      <CredentialArtifact
        institution={record.issuer?.name ?? 'Unknown issuer'}
        institutionKind={institutionKind(record.domain)}
        award={award}
        field={field}
        claims={entries}
        holder={record.subjectName ?? user?.fullName ?? 'You'}
        issued={formatDate(record.issuanceDate)}
        identifier={truncateId(record.id, 8, 6)}
        statusTone={credentialStatusTone[record.status] as 'positive' | 'danger' | 'warning'}
        statusLabel={credentialStatusLabel[record.status]}
      />

      {record.status === 'REVOKED' ? (
        <Banner tone="danger" icon={<Ban size={17} color={colors.danger700} />} title="This credential was revoked">
          {record.revocationReason ?? 'No reason was recorded.'}
        </Banner>
      ) : null}

      <Button label="Share by QR code" icon={<QrCode size={18} color={colors.white} />} onPress={() => router.push(`/share/${record.id}`)} disabled={!canShare} />
      {!canShare ? <T v="micro" color={colors.ink500} style={{ textAlign: 'center' }}>Only active credentials can be shared.</T> : null}

      <Panel>
        <PanelHeader title="Claims on this credential" description={`${entries.length} claim${entries.length === 1 ? '' : 's'} signed by the issuer. A verifier only ever sees the claims you approve.`} />
        <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {entries.length === 0 ? <T v="ui" color={colors.ink500} style={{ paddingVertical: 14 }}>No claims recorded.</T> : entries.map((e, i) => <DefinitionRow key={e.key} label={e.label} last={i === entries.length - 1}>{e.value}</DefinitionRow>)}
        </View>
      </Panel>

      <Panel>
        <PanelHeader title="Provenance" description="Who signed it, for whom, and until when." />
        <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          <DefinitionRow label="Issuer">{record.issuer?.name ?? 'Unknown issuer'}</DefinitionRow>
          {record.issuer?.did ? <DefinitionRow label="Issuer DID" mono>{record.issuer.did}</DefinitionRow> : null}
          <DefinitionRow label="Domain"><DomainMark domain={record.domain} /></DefinitionRow>
          <DefinitionRow label="Issued">{formatDateTime(record.issuanceDate)}</DefinitionRow>
          <DefinitionRow label="Expires">{record.expirationDate ? formatDateTime(record.expirationDate) : 'No expiry set'}</DefinitionRow>
          <DefinitionRow label="Signature" last>Ed25519 JWT proof, issued through Veramo</DefinitionRow>
        </View>
      </Panel>

      <Panel>
        <PanelHeader title="Lifecycle" description="Issue, consent and revocation events in order." />
        <Timeline items={timeline} />
      </Panel>

      {(data?.related.length ?? 0) > 0 ? (
        <Panel>
          <PanelHeader title="Related sharing" description="Requests that reference this credential." />
          {data!.related.map((c, i) => (
            <ListRow key={c.id} last={i === data!.related.length - 1} title={c.requestingOrg?.name ?? 'Unknown requester'} meta={c.purpose} trailing={<StatusBadge tone={consentStatusTone[c.status]} label={consentStatusLabel[c.status]} showDot={false} />} onPress={() => router.push(`/request/${c.id}`)} />
          ))}
        </Panel>
      ) : null}
    </Screen>
  );
}
