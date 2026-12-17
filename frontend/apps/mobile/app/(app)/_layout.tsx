import { Stack } from 'expo-router';
import React from 'react';
import { colors, fonts } from '../../src/theme';

export default function AppLayout() {
  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.paper0 },
    headerTintColor: colors.forest800,
    headerTitleStyle: { fontFamily: fonts.semibold, color: colors.ink950, fontSize: 16 },
    headerShadowVisible: false,
    headerBackTitle: 'Back',
    contentStyle: { backgroundColor: colors.paper0 },
  } as const;

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="request/[id]" options={{ ...header, title: 'Request' }} />
      <Stack.Screen name="credential/[id]" options={{ ...header, title: 'Credential' }} />
      <Stack.Screen name="share/[id]" options={{ ...header, title: 'Share by QR code' }} />
      <Stack.Screen name="verify/[token]" options={{ headerShown: false }} />
      <Stack.Screen name="activity" options={{ ...header, title: 'Activity' }} />
    </Stack>
  );
}
