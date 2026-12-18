import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { ClaimEntry } from '../format';
import { colors, fonts, radius, shadow } from '../theme';
import { StatusBadge } from './ui';

/** The fine-line "security print" texture on the corner of the card (same geometry as the web). */
function ImprintTexture() {
  const rays = Array.from({ length: 22 }, (_, i) => i);
  return (
    <Svg width={210} height={210} viewBox="0 0 200 200" style={{ position: 'absolute', right: -84, top: -84 }} pointerEvents="none">
      {rays.map((r) => {
        const a = (r / rays.length) * Math.PI * 2;
        return <Line key={r} x1={100} y1={100} x2={100 + Math.cos(a) * 96} y2={100 + Math.sin(a) * 96} stroke={colors.forest800} strokeOpacity={0.13} strokeWidth={0.5} />;
      })}
      {[18, 30, 42, 54, 66, 78, 90].map((rad) => (
        <Circle key={rad} cx={100} cy={100} r={rad} fill="none" stroke={colors.forest800} strokeOpacity={0.13} strokeWidth={0.5} />
      ))}
      <Circle cx={100} cy={100} r={94} fill="none" stroke={colors.forest800} strokeOpacity={0.13} strokeWidth={0.5} strokeDasharray="2 5" />
    </Svg>
  );
}

/**
 * The credential, drawn like the printed record on the web: institution header with a status
 * chip, the award title in Newsreader, a grid of claims, and a footer with holder and identifier.
 */
export function CredentialArtifact({
  institution,
  institutionKind,
  award,
  field,
  claims,
  holder,
  issued,
  identifier,
  statusTone,
  statusLabel,
}: {
  institution: string;
  institutionKind: string;
  award: string;
  field?: string;
  claims: ClaimEntry[];
  holder: string;
  issued: string;
  identifier: string;
  statusTone: 'positive' | 'danger' | 'warning';
  statusLabel: string;
}) {
  const shown = claims.slice(0, 6);
  return (
    <View style={[{ backgroundColor: colors.paper0, borderRadius: radius.surface, borderWidth: 1, borderColor: colors.line200, overflow: 'hidden' }, shadow.artifact]}>
      <ImprintTexture />
      <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: colors.line200, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.ink500 }}>{institutionKind}</Text>
          <Text numberOfLines={1} style={{ marginTop: 3, fontFamily: fonts.semibold, fontSize: 14, color: colors.ink950 }}>
            {institution}
          </Text>
        </View>
        <StatusBadge tone={statusTone} label={statusLabel} />
      </View>

      <View style={{ paddingHorizontal: 16, paddingVertical: 22 }}>
        <Text style={{ fontFamily: fonts.award, fontSize: 29, lineHeight: 32, letterSpacing: -0.4, color: colors.ink950 }}>{award}</Text>
        {field ? <Text style={{ marginTop: 6, fontFamily: fonts.regular, fontSize: 14, color: colors.ink600 }}>{field}</Text> : null}
        {shown.length > 0 ? (
          <View style={{ marginTop: 20, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
            {shown.map((c) => (
              <View key={c.key} style={{ width: '50%', paddingRight: 12 }}>
                <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.ink500 }}>{c.label}</Text>
                <Text numberOfLines={1} style={{ fontFamily: fonts.regular, fontSize: 14, color: colors.ink950 }}>{c.value}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={{ backgroundColor: colors.paper50, borderTopWidth: 1, borderTopColor: colors.line200, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.ink500 }}>Issued to</Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.regular, fontSize: 14, color: colors.ink950 }}>{holder}</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.ink500 }}>Issued {issued}</Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.ink600 }}>{identifier}</Text>
        </View>
      </View>
    </View>
  );
}
