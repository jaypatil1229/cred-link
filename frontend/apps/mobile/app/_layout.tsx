import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader';
import { Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold, useFonts } from '@expo-google-fonts/onest';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';
import { LockProvider, useLock } from '../src/auth/LockContext';
import LockScreen from '../src/components/LockScreen';
import { configureForegroundNotifications } from '../src/push';
import { colors } from '../src/theme';

void SplashScreen.preventAutoHideAsync();
configureForegroundNotifications();

function Gate({ fontsReady }: { fontsReady: boolean }) {
  const { status } = useAuth();
  const { locked } = useLock();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledId = useRef<string | null>(null);

  // Keep the splash screen until fonts are loaded and we know if the user is signed in.
  useEffect(() => {
    if (fontsReady && status !== 'loading') void SplashScreen.hideAsync();
  }, [fontsReady, status]);

  // Tapping a notification opens the right screen.
  useEffect(() => {
    if (!lastResponse || status !== 'signedIn' || locked) return;
    const id = lastResponse.notification.request.identifier;
    if (handledId.current === id) return;
    const data = lastResponse.notification.request.content.data as { type?: string; consentId?: string };
    if (data?.type === 'consent_request' && data.consentId) {
      handledId.current = id;
      router.push(`/request/${data.consentId}`);
    } else if (data?.type === 'share_used') {
      handledId.current = id;
      router.push('/activity');
    }
  }, [lastResponse, status, locked]);

  if (!fontsReady || status === 'loading') return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper0 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper0 } }}>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {/* Drawn ON TOP of the app so nothing is visible (or reset) while locked. */}
      {locked ? <LockScreen /> : null}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Onest_400Regular,
    Onest_500Medium,
    Onest_600SemiBold,
    Onest_700Bold,
    Newsreader_500Medium,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <LockProvider>
          <StatusBar style="dark" />
          {/* If a font fails to load we still start the app, using the system font. */}
          <Gate fontsReady={fontsLoaded || !!fontError} />
        </LockProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
