import { Briefcase, GraduationCap, HeartPulse, Landmark, Network } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { colors, fonts } from '../theme';

const ICONS = {
  education: GraduationCap,
  employment: Briefcase,
  finance: Landmark,
  healthcare: HeartPulse,
  college: GraduationCap,
  employer: Briefcase,
  bank: Landmark,
  hospital: HeartPulse,
  network_admin: Network,
} as const;

export const domainLabel: Record<string, string> = {
  education: 'Education',
  employment: 'Employment',
  finance: 'Finance',
  healthcare: 'Healthcare',
  college: 'Education',
  employer: 'Employment',
  bank: 'Finance',
  hospital: 'Healthcare',
  network_admin: 'Network',
};

/** Small icon + label, e.g. a graduation cap and "Education". */
export function DomainMark({ domain }: { domain: string | null | undefined }) {
  if (!domain || domain === 'all') return null;
  const Icon = ICONS[domain as keyof typeof ICONS] ?? Network;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon size={14} color={colors.ink500} strokeWidth={1.75} />
      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: colors.ink600 }}>{domainLabel[domain] ?? domain}</Text>
    </View>
  );
}

/** Round icon chip used as the leading element of list rows. */
export function DomainIcon({ domain }: { domain: string | null | undefined }) {
  const Icon = ICONS[(domain ?? '') as keyof typeof ICONS] ?? Network;
  return (
    <View
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.forest50,
        borderWidth: 1,
        borderColor: colors.line200,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={17} color={colors.forest700} strokeWidth={1.75} />
    </View>
  );
}
