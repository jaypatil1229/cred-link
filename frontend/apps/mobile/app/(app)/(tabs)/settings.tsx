import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Fingerprint, LockKeyhole } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { useAuth } from '../../../src/auth/AuthContext';
import { useLock } from '../../../src/auth/LockContext';
import { getStoredPushToken } from '../../../src/auth/storage';
import { BiometricCapability, getCapability } from '../../../src/biometric';
import { Banner, Button, DefinitionRow, ListRow, PageHeader, Panel, PanelHeader, Screen, StatusBadge, T } from '../../../src/components/ui';
import { confirmDialog, notice } from '../../../src/dialog';
import { isStaff } from '../../../src/format';
import { disablePush, enablePush, isPushPermissionGranted, pushSupportedHere } from '../../../src/push';
import { colors } from '../../../src/theme';

export default function Account() {
  const { user, logout } = useAuth();
  const lock = useLock();
  const [cap, setCap] = useState<BiometricCapability | null>(null);
  const [pushOn, setPushOn] = useState(false);
  const pushSupported = pushSupportedHere();
  const staff = isStaff(user);

  const refreshPushState = useCallback(async () => {
    setPushOn((await isPushPermissionGranted()) && !!(await getStoredPushToken()));
  }, []);

  useEffect(() => {
    void getCapability().then(setCap);
    void refreshPushState();
  }, [refreshPushState]);

  async function toggleLock(value: boolean) {
    const done = await lock.setEnabled(value);
    if (!done && value) notice('App lock stays off', 'We could not confirm it is you, so the lock was not turned on.');
  }

  async function togglePush(value: boolean) {
    if (value) {
      const status = await enablePush();
      if (status === 'denied') notice('Notifications are off', 'Allow notifications for CredLink in your phone settings, then try again.');
      if (status === 'error') notice('Could not turn on alerts', 'Something went wrong setting up notifications. Please try again later.');
    } else {
      await disablePush();
    }
    await refreshPushState();
  }

  async function signOut() {
    const yes = await confirmDialog('Sign out?', 'You will need to sign in again to see your records.', 'Sign out', true);
    if (yes) await logout();
  }

  return (
    <Screen>
      <PageHeader title="Account" description={staff ? 'Your sign-in and security on this phone.' : 'Your details, and how this phone protects your records.'} />

      <Panel>
        <PanelHeader title="Profile" />
        <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          <DefinitionRow label="Name">{user?.fullName ?? ''}</DefinitionRow>
          <DefinitionRow label="Email">{user?.email ?? ''}</DefinitionRow>
          {staff ? <DefinitionRow label="Organization" last>{user?.organizationName ?? ''}</DefinitionRow> : <DefinitionRow label="Account type" last>Citizen</DefinitionRow>}
        </View>
      </Panel>

      <Panel>
        <PanelHeader title="Security" description="Approving or withdrawing sharing needs you to prove it is you." />
        <View style={{ padding: 16, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Fingerprint size={22} color={colors.forest700} strokeWidth={1.6} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="uiMedium">Confirm with {cap ? cap.methodText : 'fingerprint or screen lock'}</T>
              <T v="micro" color={colors.ink500}>
                {cap?.hasBiometrics
                  ? `Uses your ${cap.label.toLowerCase()}. If it does not work, your screen lock PIN, pattern or password is accepted.`
                  : cap?.canAuthenticate
                    ? 'This phone has no fingerprint set up, so your screen lock PIN, pattern or password is used.'
                    : 'This phone has no screen lock. Set one in your phone settings to protect your records.'}
              </T>
            </View>
            <StatusBadge tone={cap?.canAuthenticate ? 'positive' : 'warning'} label={cap?.canAuthenticate ? 'On' : 'Not set up'} showDot={false} />
          </View>

          <View style={{ height: 1, backgroundColor: colors.line200 }} />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LockKeyhole size={22} color={colors.forest700} strokeWidth={1.6} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="uiMedium">App lock</T>
              <T v="micro" color={colors.ink500}>Ask when you open CredLink or return after 30 seconds away.</T>
            </View>
            <Switch value={lock.enabled} onValueChange={toggleLock} disabled={!cap?.canAuthenticate} trackColor={{ true: colors.forest700, false: colors.line300 }} accessibilityLabel="App lock" />
          </View>
        </View>
      </Panel>

      <Panel>
        <PanelHeader title="Notifications" />
        <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="uiMedium">{staff ? 'Verification alerts' : 'New request alerts'}</T>
            <T v="micro" color={colors.ink500}>
              {pushSupported ? (staff ? 'Get an alert when something needs attention.' : 'Get an alert when someone asks to see your records, or uses your QR code.') : 'Not available in Expo Go or on a simulator. Needs a development build on a real phone.'}
            </T>
          </View>
          <Switch value={pushOn} onValueChange={togglePush} disabled={!pushSupported} trackColor={{ true: colors.forest700, false: colors.line300 }} accessibilityLabel="Alerts" />
        </View>
      </Panel>

      <Panel>
        <ListRow last title="Activity" meta="Every recorded decision and outcome." onPress={() => router.push('/activity')} />
      </Panel>

      {!cap?.canAuthenticate && cap ? <Banner tone="warning" title="Your phone has no screen lock.">Anyone who picks it up could approve requests. Set a PIN, pattern or fingerprint in your phone settings.</Banner> : null}

      <Button label="Sign out" variant="secondary" onPress={signOut} />
      <T v="micro" color={colors.ink500} style={{ textAlign: 'center' }}>CredLink {Constants.expoConfig?.version ?? ''}</T>
    </Screen>
  );
}


