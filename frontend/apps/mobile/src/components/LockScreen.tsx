import { Fingerprint } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLock } from '../auth/LockContext';
import { getCapability } from '../biometric';
import { colors } from '../theme';
import { Logo } from './Brand';
import { Button, T } from './ui';

/** Full-screen cover shown while the app is locked. Prompts automatically. */
export default function LockScreen() {
  const { unlock } = useLock();
  const [method, setMethod] = useState('fingerprint or screen lock');
  const [failed, setFailed] = useState(false);

  const attempt = useCallback(async () => {
    setFailed(false);
    const ok = await unlock();
    if (!ok) setFailed(true);
  }, [unlock]);

  useEffect(() => {
    void getCapability().then((c) => setMethod(c.methodText));
    void attempt();
  }, [attempt]);

  return (
    <SafeAreaView style={[StyleSheet.absoluteFill, { backgroundColor: colors.forest950, zIndex: 100 }]}>
      <View style={{ flex: 1, padding: 28, justifyContent: 'space-between' }}>
        <Logo inverse />
        <View style={{ alignItems: 'center', gap: 18 }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 1, borderColor: 'rgba(252,253,252,0.25)', alignItems: 'center', justifyContent: 'center' }}>
            <Fingerprint size={34} color={colors.forest300} strokeWidth={1.5} />
          </View>
          <T v="h3" color={colors.paper0}>Locked</T>
          <T v="body" color="rgba(252,253,252,0.7)" style={{ textAlign: 'center', maxWidth: 280 }}>
            {failed ? `We couldn't confirm it's you. Try again with your ${method}.` : 'Your records stay private until you unlock CredLink.'}
          </T>
        </View>
        <Button label="Unlock" variant="inverse" onPress={attempt} />
      </View>
    </SafeAreaView>
  );
}
