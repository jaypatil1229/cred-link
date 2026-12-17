import type { ShareCreated, ShareStatus } from '@credlink/api-client';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, CircleCheck, CircleX, ShieldCheck, TimerReset } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { api, call, errorMessage } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { Banner, Button, ClaimToggleRow, EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, PanelHeader, Screen, StatusBadge, T } from '../../../src/components/ui';
import { notice } from '../../../src/dialog';
import { claimsToEntries, ClaimEntry, formatDate } from '../../../src/format';
import { colors, radius, shadow } from '../../../src/theme';
import { useAsync } from '../../../src/useAsync';
import { authorizeSensitiveAction } from '../../../src/useConfirmedAction';

type Phase = 'choose' | 'showing' | 'used' | 'expired';

const POLL_MS = 2500;

function mmss(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function ShareByQr() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { width } = useWindowDimensions();

  const { data: record, loading, error, reload } = useAsync(async () => {
    const res = await call(() => api.listCredentials({ limit: 50 }));
    return res.data?.credentials.find((c) => c.id === id) ?? null;
  });

  const fields: ClaimEntry[] = useMemo(() => {
    if (!record) return [];
    // The holder's name is part of every signed credential and is what a verifier matches to an ID.
    return [{ key: 'name', label: 'Name', value: user?.fullName ?? '' }, ...claimsToEntries(record.claims).filter((c) => c.key !== 'name')];
  }, [record, user?.fullName]);

  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('choose');
  const [share, setShare] = useState<ShareCreated | null>(null);
  const [status, setStatus] = useState<ShareStatus | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const initialised = useRef(false);

  useEffect(() => {
    if (fields.length > 0 && !initialised.current) {
      initialised.current = true;
      setSelected(fields.map((f) => f.key));
    }
  }, [fields]);

  // Countdown while the QR is on screen.
  useEffect(() => {
    if (phase !== 'showing' || !share) return;
    const tick = () => {
      const left = Math.round((new Date(share.expiresAt).getTime() - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) setPhase('expired');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, share]);

  // Ask the server whether someone has scanned it yet.
  useEffect(() => {
    if (phase !== 'showing' || !share) return;
    let alive = true;
    const poll = async () => {
      try {
        const res = await call(() => api.getShareStatus(share.id));
        if (!alive || !res.data) return;
        if (res.data.status === 'USED') {
          setStatus(res.data);
          setPhase('used');
          void Haptics.notificationAsync(res.data.outcome === 'APPROVED' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
        } else if (res.data.status === 'EXPIRED') {
          setPhase('expired');
        }
      } catch {
        // A missed poll is fine; the next one will catch up.
      }
    };
    const t = setInterval(poll, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [phase, share]);

  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  const createCode = useCallback(async () => {
    if (!record) return;
    if (selected.length === 0) {
      notice('Choose at least one field', 'Pick what the person scanning is allowed to see.');
      return;
    }
    const ok = await authorizeSensitiveAction(`Show a QR code with ${selected.length} field${selected.length === 1 ? '' : 's'}`);
    if (!ok) return;
    setBusy(true);
    try {
      const res = await call(() => api.createShare(record.id, selected));
      if (!res.data) throw new Error('The server did not return a QR code.');
      setShare(res.data);
      setStatus(null);
      setPhase('showing');
    } catch (err) {
      notice('Could not create the QR code', errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [record, selected]);

  if (loading) return <Screen edges={[]}><LoadingBlock rows={4} /></Screen>;
  if (error) return <Screen edges={[]}><ErrorBlock message={error} onRetry={reload} /></Screen>;
  if (!record) return <Screen edges={[]}><EmptyState icon={<Ban size={18} color={colors.ink500} />} title="Record not available" description="This record does not exist, or it is outside what you can see." /></Screen>;

  const qrSize = Math.min(width - 36 - 64, 260);
  const sharedLabels = fields.filter((f) => (share?.approvedClaims ?? selected).includes(f.key)).map((f) => f.label);

  if (phase === 'used' && status) {
    const good = status.outcome === 'APPROVED';
    return (
      <Screen edges={[]}>
        <View style={{ alignItems: 'center', gap: 14, padding: 28, borderRadius: radius.stage, backgroundColor: good ? colors.success50 : colors.danger50, borderWidth: 1, borderColor: good ? colors.success100 : colors.danger100 }}>
          {good ? <CircleCheck size={44} color={colors.success700} strokeWidth={1.6} /> : <CircleX size={44} color={colors.danger700} strokeWidth={1.6} />}
          <T v="h3" style={{ textAlign: 'center' }}>{good ? 'Verified' : 'The check did not pass'}</T>
          <T v="body" color={colors.ink600} style={{ textAlign: 'center' }}>
            {good ? `${status.verifiedBy?.name ?? 'The verifier'} confirmed your ${record.title}. They saw only: ${sharedLabels.join(', ')}.` : `${status.verifiedBy?.name ?? 'The verifier'} scanned your code, but verification was rejected${status.reason ? `: ${status.reason}.` : '.'} Nothing was shared.`}
          </T>
        </View>
        <Banner tone="neutral">This code has been used and no longer works. The event is on your activity trail.</Banner>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (phase === 'showing' && share) {
    return (
      <Screen edges={[]}>
        <PageHeader title="Show this to the verifier" description="They scan it with the CredLink app. It works once." />
        <View style={[{ alignItems: 'center', gap: 16, padding: 20, borderRadius: radius.stage, backgroundColor: colors.celadon100, borderWidth: 1, borderColor: colors.celadon300 }, shadow.raised]}>
          <View style={{ backgroundColor: colors.white, padding: 16, borderRadius: radius.surface }}>
            <QRCode value={share.qrPayload} size={qrSize} color={colors.forest950} backgroundColor={colors.white} ecl="M" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TimerReset size={16} color={remaining < 60 ? colors.warning700 : colors.ink600} />
            <T v="uiMedium" color={remaining < 60 ? colors.warning700 : colors.ink800}>Expires in {mmss(remaining)}</T>
          </View>
        </View>

        <Panel>
          <PanelHeader title="They will see" description={`${sharedLabels.length} field${sharedLabels.length === 1 ? '' : 's'} from ${record.title}.`} />
          <View style={{ padding: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sharedLabels.map((l) => <StatusBadge key={l} tone="brand" label={l} showDot={false} />)}
          </View>
        </Panel>

        <Banner tone="neutral" icon={<ShieldCheck size={17} color={colors.ink600} />}>
          Waiting for a scan. You will be notified here and on your phone when it is used.
        </Banner>
        <Button label="Stop sharing" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (phase === 'expired') {
    return (
      <Screen edges={[]}>
        <EmptyState icon={<TimerReset size={18} color={colors.ink500} />} title="This code has expired" description="For your safety a QR code only works for five minutes, and only once." action={<Button label="Create a new code" onPress={() => setPhase('choose')} />} />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <PageHeader title="Share by QR code" description={`Choose what the person scanning will see from ${record.title}. The code works once and stops after five minutes.`} />
      <Panel>
        <PanelHeader title="What to share" description="Every field starts selected. Clear the ones you do not want to show." action={<T v="micro" color={colors.ink500}>{selected.length} of {fields.length}</T>} />
        {fields.map((f, i) => (
          <ClaimToggleRow key={f.key} label={f.label} value={f.value} checked={selected.includes(f.key)} onToggle={() => toggle(f.key)} last={i === fields.length - 1} />
        ))}
      </Panel>
      <Banner tone="neutral" icon={<ShieldCheck size={17} color={colors.ink600} />}>
        The code holds a random one-time secret, not your record. The verifier's app checks the issuer's signature and trust before showing any value.
      </Banner>
      <Button label="Show QR code" onPress={createCode} loading={busy} disabled={selected.length === 0} />
      <T v="micro" color={colors.ink500} style={{ textAlign: 'center' }}>Issued {formatDate(record.issuanceDate)} · asks for your fingerprint or screen lock</T>
    </Screen>
  );
}
