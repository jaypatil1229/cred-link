import type { ShareRedeemResult } from '@credlink/api-client';
import { CircleCheck, CircleX, ScanLine } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { claimsToEntries, formatDateTime } from '../format';
import { colors, fonts, radius } from '../theme';
import { DomainMark } from './Domain';
import { Button, CheckRow, DefinitionRow, Panel, PanelHeader, Screen, T } from './ui';

/** What a verifier sees after a scan: the verdict, the shared fields and the ordered checks. */
export function ScanResult({ result, onAgain }: { result: ShareRedeemResult; onAgain: () => void }) {
  const ok = result.verified;
  const claims = claimsToEntries(result.sharedClaims);
  const crypto = result.cryptographicCheck;
  const trust = result.trustRegistryCheck;
  const life = result.lifecycleCheck;
  const lifeOk = life ? !life.isRevoked && !life.isExpired && life.status === 'VALID' : null;

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 12, padding: 26, borderRadius: radius.stage, backgroundColor: ok ? colors.success50 : colors.danger50, borderWidth: 1, borderColor: ok ? colors.success100 : colors.danger100 }}>
        {ok ? <CircleCheck size={48} color={colors.success700} strokeWidth={1.5} /> : <CircleX size={48} color={colors.danger700} strokeWidth={1.5} />}
        <T v="h2" style={{ textAlign: 'center', color: ok ? colors.success700 : colors.danger700 }}>{ok ? 'Verified' : 'Rejected'}</T>
        <T v="body" color={colors.ink800} style={{ textAlign: 'center' }}>{result.credential.title}</T>
        <DomainMark domain={result.credential.domain} />
        {!ok ? <T v="uiMedium" color={colors.danger700} style={{ textAlign: 'center', fontFamily: fonts.semibold }}>{result.reason ?? 'The record could not be verified.'}</T> : null}
      </View>

      {ok ? (
        <Panel>
          <PanelHeader title="Shared with you" description="Only the fields this person chose to show." />
          <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {claims.length === 0 ? <T v="ui" color={colors.ink500} style={{ paddingVertical: 14 }}>No fields were shared.</T> : claims.map((c, i) => <DefinitionRow key={c.key} label={c.label} last={i === claims.length - 1}>{c.value}</DefinitionRow>)}
          </View>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader title="Checks" description="Each check is separate, in the order it runs." />
        <CheckRow
          ok={crypto ? crypto.signatureValid : 'info'}
          title="Signature"
          detail={crypto ? (crypto.signatureValid ? `Valid · ${crypto.algorithm}` : 'The signature does not match the record.') : 'Not reached.'}
        />
        <CheckRow
          ok={trust ? trust.isTrusted : 'info'}
          title="Issuer trust"
          detail={trust ? (trust.isTrusted ? `${trust.issuerName ?? 'The issuer'} is registered${trust.accreditedFor ? ` and accredited for ${trust.accreditedFor}` : ''}.` : `Not trusted (${String(trust.trustStatus).toLowerCase()}).`) : 'Not reached.'}
        />
        <CheckRow
          ok={lifeOk === null ? 'info' : lifeOk}
          title="Status"
          detail={life ? (lifeOk ? 'Active · no revocation recorded.' : life.isRevoked ? 'This credential was revoked.' : life.isExpired ? 'This credential has expired.' : `Status: ${life.status}.`) : 'Not reached.'}
        />
        <CheckRow ok={ok ? true : 'info'} title="Consent" detail={ok ? 'The holder approved this visit. The approval is now used up.' : 'No data was released.'} last />
      </Panel>

      <Panel>
        <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          <DefinitionRow label="Purpose">{result.purpose}</DefinitionRow>
          <DefinitionRow label="Checked by">{result.scannedBy.name}</DefinitionRow>
          <DefinitionRow label="Checked at" last>{formatDateTime(result.verifiedAt)}</DefinitionRow>
        </View>
      </Panel>

      <Button label="Scan another" icon={<ScanLine size={18} color={colors.white} />} onPress={onAgain} />
    </Screen>
  );
}
