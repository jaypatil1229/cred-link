import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { CircleX, ScanLine } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, Screen, T } from '../../../src/components/ui';
import { parseRequestId } from '../../../src/qr';
import { colors } from '../../../src/theme';

export default function ScanRequest() {
  const [permission, requestPermission] = useCameraPermissions();
  const [hint, setHint] = useState<string | null>(null);
  const locked = useRef(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      return () => {
        if (hintTimer.current) clearTimeout(hintTimer.current);
      };
    }, []),
  );

  const onScan = useCallback(({ data }: { data: string }) => {
    if (locked.current) return;
    const requestId = parseRequestId(data);
    if (!requestId) {
      locked.current = true;
      setHint('That QR is not a CredLink request. Scan the request QR shown by the organization.');
      hintTimer.current = setTimeout(() => {
        locked.current = false;
        setHint(null);
      }, 2200);
      return;
    }

    locked.current = true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push(`/request/${requestId}`);
  }, []);

  if (!permission) return <Screen><View /></Screen>;

  if (!permission.granted) {
    return (
      <Screen>
        <EmptyState
          icon={<ScanLine size={20} color={colors.forest700} />}
          title="Scan a request QR"
          description="The camera reads the request link so you can review it in CredLink. Scanning does not approve or share your record."
          action={permission.canAskAgain
            ? <Button label="Allow camera" onPress={() => void requestPermission()} />
            : <Button label="Open phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />}
        />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.forest950 }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={onScan}
      />
      <SafeAreaView edges={['top']} style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={{ flex: 1, justifyContent: 'space-between', padding: 20 }} pointerEvents="box-none">
          <View style={{ gap: 6 }}>
            <T v="h3" color={colors.paper0}>Scan a request</T>
            <T v="ui" color="rgba(252,253,252,0.8)">Point your camera at the QR shown by the requester. You will review the request before deciding.</T>
          </View>
          <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
            <View style={{ width: 250, height: 250, borderWidth: 3, borderColor: colors.forest300, borderRadius: 24 }} />
            {hint ? <View style={{ marginTop: 18 }}><T v="uiMedium" color={colors.warning100} style={{ textAlign: 'center' }}>{hint}</T></View> : null}
          </View>
          <View style={{ height: 48 }} />
        </View>
      </SafeAreaView>
    </View>
  );
}
