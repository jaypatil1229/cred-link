import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';
import { Logo } from './Brand';
import { T } from './ui';

/**
 * Sign-in / register layout. The credential story sits on the evergreen top;
 * the working form sits on a quiet paper sheet, as on the web.
 */
export function AuthShell({
  panelTitle,
  panelPoints,
  title,
  description,
  footer,
  children,
}: {
  panelTitle: string;
  panelPoints: string[];
  title: string;
  description: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.forest950 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <SafeAreaView edges={['top']} style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 30, gap: 24 }}>
            <Logo inverse />
            <T v="h3" color={colors.paper0} style={{ fontSize: 26, lineHeight: 30, maxWidth: 320 }}>{panelTitle}</T>
            <View>
              {panelPoints.map((point, i) => (
                <View key={point} style={{ flexDirection: 'row', gap: 14, paddingBottom: i === panelPoints.length - 1 ? 0 : 16 }}>
                  <View style={{ width: 23, alignItems: 'center' }}>
                    <View style={{ width: 23, height: 23, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(252,253,252,0.3)', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.forest950 }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.forest300 }} />
                    </View>
                    {i < panelPoints.length - 1 ? <View style={{ position: 'absolute', top: 24, bottom: -16, width: 1, backgroundColor: 'rgba(252,253,252,0.15)' }} /> : null}
                  </View>
                  <T v="ui" color="rgba(252,253,252,0.78)" style={{ flex: 1, lineHeight: 21 }}>{point}</T>
                </View>
              ))}
            </View>
          </SafeAreaView>

          <View style={{ flex: 1, backgroundColor: colors.paper0, borderTopLeftRadius: radius.stage + 8, borderTopRightRadius: radius.stage + 8, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36, gap: 20 }}>
            <View style={{ gap: 8 }}>
              <T v="h2" style={{ fontSize: 26, lineHeight: 29 }}>{title}</T>
              <T v="body" color={colors.ink600}>{description}</T>
            </View>
            <View style={{ gap: 16 }}>{children}</View>
            {footer}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
