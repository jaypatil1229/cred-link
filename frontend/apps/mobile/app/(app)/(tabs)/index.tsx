import type { AuditLogRecord, ConsentRecord, CredentialRecord } from '@credlink/api-client';
import { router } from 'expo-router';
import { BadgeCheck, Inbox, ScanLine, ShieldCheck, Stamp } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { api, call } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { DomainIcon, DomainMark } from '../../../src/components/Domain';
import { Banner, Button, EmptyState, ErrorBlock, ListRow, LoadingBlock, PageHeader, Panel, PanelHeader, Screen, StatTile, StatusBadge, T } from '../../../src/components/ui';
import {
  consentStatusLabel,
  consentStatusTone,
  credentialStatusLabel,
  credentialStatusTone,
  eventLabel,
  formatDate,
  formatRelative,
  isStaff,
} from '../../../src/format';
import { colors } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';

export default function Overview() {
  const { user } = useAuth();
  return isStaff(user) ? <InstitutionOverview /> : <CitizenOverview />;
}

function CitizenOverview() {
  const { user } = useAuth();

  const { data, loading, error, refreshing, refresh, reload } = useAsync(async () => {
    const [consents, credentials] = await Promise.all([call(() => api.listConsents({ limit: 50 })), call(() => api.listCredentials({ limit: 50 }))]);
    return {
      consents: ((consents.data?.consents ?? []) as ConsentRecord[]).filter((c) => c.citizenId === user?.id),
      credentials: ((credentials.data?.credentials ?? []) as CredentialRecord[]).filter((c) => c.subjectId === user?.id),
    };
  });

  const pending = data?.consents.filter((c) => c.status === 'PENDING') ?? [];
  const approved = data?.consents.filter((c) => c.status === 'APPROVED') ?? [];
  const used = data?.consents.filter((c) => c.status === 'EXPIRED').length ?? 0;
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const records = data?.credentials ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHeader
        eyebrow="Citizen workspace"
        title={`Good to see you, ${firstName}`}
        description="These are the records CredLink holds for you, and the decisions waiting on you. Nothing is shared without your approval."
        actions={
          pending.length > 0 ? (
            <Button label={`Review ${pending.length} request${pending.length === 1 ? '' : 's'}`} icon={<Inbox size={17} color={colors.white} />} onPress={() => router.push('/requests')} />
          ) : (
            <Button label="View my records" variant="secondary" onPress={() => router.push('/credentials')} />
          )
        }
      />

      {loading ? <LoadingBlock rows={4} /> : null}
      {error ? <ErrorBlock message={error} onRetry={reload} /> : null}

      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatTile label="Records held" value={records.length} hint="Across all institutions" />
            <StatTile label="Awaiting you" value={pending.length} tone={pending.length > 0 ? 'warning' : 'neutral'} hint={pending.length > 0 ? 'Need a decision' : 'Nothing pending'} onPress={() => router.push('/requests')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatTile label="Active approvals" value={approved.length} tone="positive" hint="Sharing allowed" />
            <StatTile label="Shares used" value={used} hint="Already verified once" />
          </View>

          <Panel>
            <PanelHeader title="Needs your decision" description="A requester has asked for specific claims. Approve all, approve some, or decline." />
            {pending.length === 0 ? (
              <T v="ui" color={colors.ink500} style={{ textAlign: 'center', padding: 28 }}>No requests are waiting on you right now.</T>
            ) : (
              pending.slice(0, 4).map((c, i, arr) => (
                <ListRow
                  key={c.id}
                  last={i === arr.length - 1}
                  leading={<DomainIcon domain={c.domain} />}
                  title={c.requestingOrg?.name ?? 'Unknown requester'}
                  meta={`${c.purpose} · asked ${formatRelative(c.createdAt)}`}
                  trailing={<StatusBadge tone={consentStatusTone[c.status]} label={consentStatusLabel[c.status]} showDot={false} />}
                  onPress={() => router.push(`/request/${c.id}`)}
                />
              ))
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Records you hold" description="Issued and signed by the institution named on each record." />
            {records.length === 0 ? (
              <T v="ui" color={colors.ink500} style={{ textAlign: 'center', padding: 28 }}>No records have been issued to you yet.</T>
            ) : (
              records.slice(0, 5).map((c, i, arr) => (
                <ListRow
                  key={c.id}
                  last={i === arr.length - 1}
                  leading={<DomainIcon domain={c.domain} />}
                  title={c.title}
                  meta={`${c.issuer?.name ?? 'Unknown issuer'} · issued ${formatDate(c.issuanceDate)}`}
                  trailing={<StatusBadge tone={credentialStatusTone[c.status]} label={credentialStatusLabel[c.status]} showDot={false} />}
                  onPress={() => router.push(`/credential/${c.id}`)}
                />
              ))
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Approvals you have given" description="Each approval is bound to one organization, one purpose and a set of claims." />
            {approved.length === 0 ? (
              <T v="ui" color={colors.ink500} style={{ textAlign: 'center', padding: 28 }}>You have not approved any sharing yet.</T>
            ) : (
              approved.map((c, i) => (
                <ListRow
                  key={c.id}
                  last={i === approved.length - 1}
                  title={c.requestingOrg?.name ?? 'Unknown requester'}
                  meta={`${c.purpose} · ${c.approvedClaims.length} of ${c.requestedClaims.length} claims shared`}
                  onPress={() => router.push(`/request/${c.id}`)}
                />
              ))
            )}
          </Panel>
        </>
      ) : null}
    </Screen>
  );
}

function InstitutionOverview() {
  const { user } = useAuth();
  const { data, loading, error, refreshing, refresh, reload } = useAsync(async () => {
    const res = await call(() => api.listAuditLogs({ limit: 6 }));
    return (res.data?.logs ?? []) as AuditLogRecord[];
  });
  const approved = user?.organizationStatus === 'APPROVED';

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHeader
        eyebrow={user?.organizationDomain ? <DomainMark domain={user.organizationDomain} /> : undefined}
        title={user?.organizationName ?? 'Organization workspace'}
        description="Scan a person's CredLink QR code to verify the record they choose to show you. Issuing records and managing requests are done on the web portal."
        meta={
          <>
            <StatusBadge tone={approved ? 'positive' : 'warning'} label={approved ? 'Approved' : 'Awaiting network approval'} />
            {user?.organizationCode ? <T v="mono" color={colors.ink600}>{user.organizationCode}</T> : null}
          </>
        }
        actions={<Button label="Scan a QR code" icon={<ScanLine size={18} color={colors.white} />} onPress={() => router.push('/scan')} disabled={!approved} />}
      />

      {!approved ? (
        <Banner tone="warning" title="Verification is not available yet.">
          Your organization has to be approved by the network before it can verify records.
        </Banner>
      ) : null}

      <Panel>
        <PanelHeader title="Recent activity" description="Decisions and outcomes recorded for your organization." />
        {loading ? <View style={{ padding: 16 }}><LoadingBlock rows={3} /></View> : null}
        {error ? <View style={{ padding: 16 }}><ErrorBlock message={error} onRetry={reload} /></View> : null}
        {data && data.length === 0 ? <EmptyState icon={<ShieldCheck size={18} color={colors.ink500} />} title="Nothing recorded yet" description="Verifications you run will appear here." /> : null}
        {data?.map((log, i) => (
          <ListRow
            key={log.id}
            last={i === data.length - 1}
            leading={<Stamp size={18} color={colors.forest700} />}
            title={eventLabel(log.eventType)}
            meta={`${log.action} · ${formatRelative(log.timestamp)}`}
            trailing={log.outcome !== 'SUCCESS' ? <StatusBadge tone="danger" label="Failed" showDot={false} /> : undefined}
          />
        ))}
      </Panel>
    </Screen>
  );
}
