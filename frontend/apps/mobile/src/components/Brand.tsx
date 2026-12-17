import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../theme';

/**
 * The CredLink mark: two open links interlock to form a chain, with one solid node
 * where they meet. Same paths as the web logo (frontend-v2/components/ui/logo.tsx).
 */
export function LogoMark({ size = 24, color = colors.forest800 }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round">
      <Path d="M10.9 6.55A6.05 6.05 0 1 0 10.9 17.45" />
      <Path d="M13.1 6.55A6.05 6.05 0 1 1 13.1 17.45" />
      <Circle cx={12} cy={12} r={1.35} fill={color} stroke="none" />
    </Svg>
  );
}

export function Logo({ inverse = false, size = 24 }: { inverse?: boolean; size?: number }) {
  const color = inverse ? colors.paper0 : colors.forest800;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LogoMark size={size} color={color} />
      <Text style={{ fontFamily: fonts.semibold, fontSize: 17, letterSpacing: -0.5, color: inverse ? colors.paper0 : colors.ink950 }}>
        CredLink
      </Text>
    </View>
  );
}
