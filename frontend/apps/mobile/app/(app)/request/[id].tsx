import type { ConsentRecord } from '@credlink/api-client';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, Check, Fingerprint, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api, call, errorMessage } from '../../../src/api';
import { getCapability } from '../../../src/biometric';
import { DomainIcon, DomainMark } from '../../../src/components/Domain';
import {
  Banner,
  Button,
  ClaimToggleRow,
  DefinitionRow,
  EmptyState,
  ErrorBlock,
  ListRow,
  LoadingBlock,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  Screen,
  StatusBadge,
  T,
  Timeline,
  TimelineItem,
} from '../../../src/components/ui';
import { confirmDialog, notice } from '../../../src/dialog';
import { claimsToEntries, consentStatusLabel, consentStatusTone, credentialStatusLabel, credentialStatusTone, formatDateTime, prettyKey, truncateId } from '../../../src/format';
import { colors, fonts, radius } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';
import { authorizeSensitiveAction } from '../../../src/useConfirmedAction';
import { notifyRequestsChanged } from '../../../src/usePendingCount';

const EXPIRY_CHOICES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '1 year' },
];

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: consent, loading, error, reload } = useAsync<ConsentRecord | null>(async () => {
    const res = await call(() => api.getConsent(String(id)));
    return res.data ?? null;
  });

  if (loading) return <Screen edges={[]}><LoadingBlock rows={5} /></Screen>;
  if (error || !consent) {
    return (
      <Screen edges={[]}>
        {error ? <ErrorBlock message={error} onRetry={reload} /> : <EmptyState icon={<Ban size={18} color={colors.ink500} />} title="Request not available" description="This request does not exist, or it is outside what you can see." />}
      </Screen>
    );
  }
  return <Workspace consent={consent} onChanged={reload} />;
}

function Workspace({ consent, onChanged }: { consent: ConsentRecord; onChanged: () => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [expiryDays, setExpiryDays] = useState(30);
  const [busy, setBusy] = useState<null | 'approve' | 'decline' | 'withdraw'>(null);
  const [method, setMethod] = useState('fingerprint or screen lock');

  useEffect(() => {
    void getCapability().then((c) => setMethod(c.methodText));
  }, []);

  const orgName = consent.requestingOrg?.name ?? 'A requester';
  const asksForAll = consent.requestedClaims.includes('all');
  const requestedKeys = consent.requestedClaims.filter((c) => c !== 'all');
  const noFieldList = requestedKeys.length === 0 && !asksForAll;
  const isPending = consent.status === 'PENDING';
  const isApproved = consent.status === 'APPROVED';

  useEffect(() => {
    if (isPending) setSelected(requestedKeys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent.id, consent.status]);

  const values = useMemo(() => new Map(claimsToEntries(consent.credential?.claims).map((e) => [e.key, e.value])), [consent.credential]);

  const timeline: TimelineItem[] = useMemo(() => {
    const items: TimelineItem[] = [
      {
        id: 'created',
        title: 'Request created',
        meta: formatDateTime(consent.createdAt),
        tone: 'brand',
        body: `${orgName} asked for ${consent.requestedClaims.length} claim${consent.requestedClaims.length === 1 ? '' : 's'}. Purpose: ${consent.purpose}`,
      },
    ];
    if (consent.status !== 'PENDING') {
      const declined = consent.status === 'DENIED';
      const withdrawn = consent.status === 'REVOKED';
      items.push({
        id: 'decision',
        title: declined ? 'You declined the request' : withdrawn ? 'You withdrew your approval' : 'You approved sharing',
        meta: formatDateTime(consent.grantedAt ?? consent.updatedAt),
        tone: declined || withdrawn ? 'danger' : 'positive',
        body: declined ? undefined : `${consent.approvedClaims.length} of ${consent.requestedClaims.length} claims shared.`,
      });
    }
    if (consent.status === 'EXPIRED') {
      items.push({ id: 'expired', title: 'No longer usable', meta: formatDateTime(consent.expiresAt), tone: 'neutral', body: 'This approval was used once or its time window ended.' });
    }
    return items;
  }, [consent, orgName]);

  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  async function done(message: string) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    notifyRequestsChanged();
    notice('Done', message);
    onChanged();
  }

  async function approve() {
    const canPickFields = !noFieldList && !asksForAll;
    // The backend treats an EMPTY list as "everything requested", so never send an empty one.
    if (canPickFields && selected.length === 0) {
      notice('Select at least one claim', 'Choose what you are happy to share, or decline the request.');
      return;
    }
    // Prove it is really the owner (fingerprint, face, or screen lock).
    const ok = await authorizeSensitiveAction(`Approve sharing with ${orgName}`);
    if (!ok) return;

    setBusy('approve');
    try {
      const expiresAt = new Date(Date.now() + expiryDays * 86_400_000).toISOString();
      await call(() => api.respondConsent(consent.id, 'APPROVE', canPickFields ? selected : undefined, expiresAt));
      await done(`${orgName} can now read exactly what you approved. You can withdraw this at any time.`);
    } catch (err) {
      notice('Could not approve', errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function decline() {
    const yes = await confirmDialog('Decline this request?', `${orgName} will not be able to read any claim from the linked record.`, 'Decline request', true);
    if (!yes) return;
    setBusy('decline');
    try {
      await call(() => api.respondConsent(consent.id, 'DENY'));
      await done('The request was declined. Nothing was shared.');
    } catch (err) {
      notice('Could not decline', errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function withdraw() {
    const yes = await confirmDialog('Withdraw your approval?', `Access ends immediately. ${orgName} will no longer be able to read your records.`, 'Withdraw approval', true);
    if (!yes) return;
    const ok = await authorizeSensitiveAction(`Withdraw sharing with ${orgName}`);
    if (!ok) return;
    setBusy('withdraw');
    try {
      await call(() => api.revokeConsent(consent.id));
      await done('Access was withdrawn and recorded on your activity trail.');
    } catch (err) {
      notice('Could not withdraw', errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const approveLabel = noFieldList || asksForAll ? 'Approve sharing' : selected.length === requestedKeys.length ? 'Approve all claims' : `Approve ${selected.length} claim${selected.length === 1 ? '' : 's'}`;

  return (
    <Screen edges={[]}>
      <PageHeader
        eyebrow={<DomainMark domain={consent.domain} />}
        title={consent.purpose}
        description={`${orgName} asked you for specific claims${consent.credential ? ` from ${consent.credential.title}` : ''}.`}
        meta={
          <>
            <StatusBadge tone={consentStatusTone[consent.status]} label={consentStatusLabel[consent.status]} />
            <T v="mono" color={colors.ink500}>{truncateId(consent.id)}</T>
          </>
        }
      />

      {noFieldList ? (
        <Banner tone="warning" title="No specific claims were listed.">
          Approving this request may share the whole credential. Only approve if you trust {orgName}.
        </Banner>
      ) : null}
      {asksForAll ? <Banner tone="warning" title={`${orgName} is asking for everything in this record.`} /> : null}

      {requestedKeys.length > 0 ? (
        <Panel>
          <PanelHeader
            title="Claims requested"
            description={isPending ? 'Every claim starts selected. Clear the ones you do not want to share.' : 'The intersection of what was signed, requested and approved.'}
            action={isPending ? <T v="micro" color={colors.ink500}>{selected.length} of {requestedKeys.length}</T> : undefined}
          />
          {requestedKeys.map((key, i) => {
            const shared = consent.approvedClaims.includes(key) || consent.approvedClaims.includes('all');
            return isPending ? (
              <ClaimToggleRow key={key} label={prettyKey(key)} value={values.get(key)} checked={selected.includes(key)} onToggle={() => toggle(key)} last={i === requestedKeys.length - 1} />
            ) : (
              <ListRow key={key} last={i === requestedKeys.length - 1} title={prettyKey(key)} meta={values.get(key) ?? 'Value not shown'} trailing={<StatusBadge tone={shared ? 'positive' : 'neutral'} label={shared ? 'Shared' : 'Not shared'} showDot={false} />} />
            );
          })}
        </Panel>
      ) : null}

      {isPending ? (
        <Panel>
          <PanelHeader title="Your decision" description="Approval is bound to this organization, this purpose and the claims you keep selected." />
          <PanelBody>
            <View style={{ gap: 8 }}>
              <T v="uiMedium" color={colors.ink800}>Approval valid for</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {EXPIRY_CHOICES.map((c) => {
                  const active = c.days === expiryDays;
                  return (
                    <Pressable
                      key={c.days}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      onPress={() => setExpiryDays(c.days)}
                      style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.control, borderWidth: active ? 2 : 1, borderColor: active ? colors.forest700 : colors.line300, backgroundColor: active ? colors.forest50 : colors.paper0 }}
                    >
                      <T v="ui" color={active ? colors.forest800 : colors.ink600} style={{ fontFamily: active ? fonts.semibold : fonts.medium }}>{c.label}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Button label={approveLabel} icon={<Check size={18} color={colors.white} strokeWidth={2.4} />} onPress={approve} loading={busy === 'approve'} disabled={busy !== null || (!noFieldList && !asksForAll && selected.length === 0)} />
            <Button label="Decline the request" variant="tertiary" icon={<X size={17} color={colors.ink800} />} onPress={decline} loading={busy === 'decline'} disabled={busy !== null} />
            <Banner tone="neutral" icon={<Fingerprint size={17} color={colors.ink600} />}>
              {`Approving asks for your ${method}. It lets this organization read exactly the claims you keep selected, not the whole record, and you can withdraw it later.`}
            </Banner>
          </PanelBody>
        </Panel>
      ) : null}

      {isApproved ? (
        <Panel>
          <PanelHeader title="Withdraw this approval" description="Withdrawal takes effect immediately and is recorded." />
          <PanelBody>
            <Button label="Withdraw approval" variant="danger" icon={<Ban size={17} color={colors.white} />} onPress={withdraw} loading={busy === 'withdraw'} disabled={busy !== null} />
          </PanelBody>
        </Panel>
      ) : null}

      {consent.status === 'EXPIRED' ? (
        <Banner tone="neutral" title="This approval is no longer usable.">
          It was used for one verification, or its window closed. Ask the organization to raise a new request if you still want to share.
        </Banner>
      ) : null}

      <Panel>
        <PanelHeader title="Request details" />
        <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          <DefinitionRow label="Requesting organization">{orgName}</DefinitionRow>
          <DefinitionRow label="Purpose">{consent.purpose}</DefinitionRow>
          <DefinitionRow label="Requested">{formatDateTime(consent.createdAt)}</DefinitionRow>
          <DefinitionRow label="Granted">{consent.grantedAt ? formatDateTime(consent.grantedAt) : 'Not granted'}</DefinitionRow>
          <DefinitionRow label="Expires" last>{consent.expiresAt ? formatDateTime(consent.expiresAt) : 'No expiry'}</DefinitionRow>
        </View>
      </Panel>

      {consent.credential ? (
        <Panel>
          <PanelHeader title="Linked credential" description="The record this request is scoped to." />
          <ListRow
            last
            leading={<DomainIcon domain={consent.credential.domain} />}
            title={consent.credential.title}
            meta={consent.credential.credentialType}
            trailing={<StatusBadge tone={credentialStatusTone[consent.credential.status]} label={credentialStatusLabel[consent.credential.status]} showDot={false} />}
            onPress={() => consent.credentialId && router.push(`/credential/${consent.credentialId}`)}
          />
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader title="Activity" description="Decisions and outcomes recorded for this request." />
        <Timeline items={timeline} />
      </Panel>
    </Screen>
  );
}
