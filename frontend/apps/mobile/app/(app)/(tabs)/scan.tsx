import type { ShareRedeemResult } from '@credlink/api-client';
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { CircleX, Flashlight, FlashlightOff, ScanLine } from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, call, errorMessage } from '../../../src/api';
import { Banner, Button, EmptyState, Screen, T } from '../../../src/components/ui';
import { ScanResult } from '../../../src/components/ScanResult';
import { parseToken } from '../../../src/qr';
import { colors, radius } from '../../../src/theme';

type State =
  | { kind: 'scanning' }
  | { kind: 'working' }
  | { kind: 'result'; result: ShareRedeemResult }
  | { kind: 'error'; message: string };

export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [torch, setTorch] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const lock = useRef(false);

  const reset = useCallback(() => {
    lock.current = false;
    setHint(null);
    setState({ kind: 'scanning' });
  }, []);

  const onScan = useCallback(async ({ data }: { data: string }) => {
    if (lock.current) return;
    const token = parseToken(data);
    if (!token) {
      // Ignore other QR codes, but tell the user once in a while why nothing happens.
      lock.current = true;
      setHint('That is not a CredLink QR code.');
      setTimeout(() => {
        lock.current = false;
        setHint(null);
      }, 2000);
      return;
    }
    lock.current = true;
    setState({ kind: 'working' });
    try {
      const res = await call(() => api.redeemShare(token));
      if (!res.data) throw new Error('No result was returned.');
      await Haptics.notificationAsync(res.data.verified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
      setState({ kind: 'result', result: res.data });
    } catch (err) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setState({ kind: 'error', message: errorMessage(err) });
    }
  }, []);

  if (state.kind === 'result') return <ScanResult result={state.result} onAgain={reset} />;

  if (state.kind === 'error') {
    return (
      <Screen>
        <EmptyState icon={<CircleX size={20} color={colors.danger700} />} title="This code could not be used" description={state.message} action={<Button label="Scan again" onPress={reset} />} />
      </Screen>
    );
  }

  if (!permission) return <Screen><View /></Screen>;

  if (!permission.granted) {
    return (
      <Screen>
        <EmptyState
          icon={<ScanLine size={20} color={colors.forest700} />}
          title="Scan a CredLink QR code"
          description="The camera is only used to read QR codes that people show you. Nothing is recorded or saved."
          action={
            permission.canAskAgain ? (
              <Button label="Allow camera" onPress={() => void requestPermission()} />
            ) : (
              <Button label="Open phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />
            )
          }
        />
        {!permission.canAskAgain ? <Banner tone="warning" title="Camera access is turned off.">Allow the camera for CredLink in your phone settings, then come back.</Banner> : null}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.forest950 }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={state.kind === 'scanning' ? onScan : undefined}
      />
      <SafeAreaView edges={['top']} style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={{ flex: 1, justifyContent: 'space-between', padding: 20 }} pointerEvents="box-none">
          <View style={{ gap: 6 }}>
            <T v="h3" color={colors.paper0}>Verify a record</T>
            <T v="ui" color="rgba(252,253,252,0.8)">Point the camera at the QR code on the person's CredLink app.</T>
          </View>

          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 250, height: 250 }}>
              {[
                { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 18 },
                { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 18 },
                { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 18 },
                { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 18 },
              ].map((s, i) => (
                <View key={i} style={[{ position: 'absolute', width: 44, height: 44, borderColor: colors.forest300 }, s]} />
              ))}
            </View>
            {state.kind === 'working' ? <T v="uiMedium" color={colors.paper0} style={{ marginTop: 18 }}>Checking the record…</T> : null}
            {hint ? <T v="uiMedium" color={colors.warning100} style={{ marginTop: 18 }}>{hint}</T> : null}
          </View>

          <View style={{ alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={torch ? 'Turn torch off' : 'Turn torch on'}
              onPress={() => setTorch((t) => !t)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 11, borderRadius: radius.pill, backgroundColor: 'rgba(16,45,36,0.75)', borderWidth: 1, borderColor: 'rgba(252,253,252,0.25)' }}
            >
              {torch ? <Flashlight size={17} color={colors.paper0} /> : <FlashlightOff size={17} color={colors.paper0} />}
              <T v="uiMedium" color={colors.paper0}>{torch ? 'Torch on' : 'Torch off'}</T>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
