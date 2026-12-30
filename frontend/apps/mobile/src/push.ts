import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api, call } from './api';
import { getStoredPushToken, setStoredPushToken } from './auth/storage';

export const CONSENT_CHANNEL = 'consent-requests';

/** How notifications look while the app is open: show a banner. */
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Remote push does not work inside the Expo Go app (Android, SDK 53+). Needs a development build. */
export function pushSupportedHere(): boolean {
  if (!Device.isDevice) return false; // simulators can't receive real push
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return false; // Expo Go
  return true;
}

export type PushStatus = 'enabled' | 'denied' | 'unsupported' | 'error';

/**
 * Asks permission, gets this phone's Expo push token and tells the backend.
 * Safe to call on every login: the backend upserts the token.
 */
export async function enablePush(): Promise<PushStatus> {
  if (!pushSupportedHere()) return 'unsupported';

  try {
    if (Platform.OS === 'android') {
      // Android requires a channel BEFORE asking for a token.
      await Notifications.setNotificationChannelAsync(CONSENT_CHANNEL, {
        name: 'Data requests',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1B6B4A',
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return 'denied';

    const configuredProjectId = Constants.expoConfig?.extra?.eas?.projectId;
    const projectId = (typeof configuredProjectId === 'string' && configuredProjectId.trim()) ||
      Constants.easConfig?.projectId?.trim();
    if (!projectId) {
      console.warn('[push] No EAS projectId. Run `eas init` and put it in app.json extra.eas.projectId');
      return 'error';
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await call(() =>
      api.registerPushToken({
        token,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        deviceName: Device.deviceName ?? undefined,
      })
    );
    await setStoredPushToken(token);
    return 'enabled';
  } catch (err) {
    console.warn('[push] registration failed', err);
    return 'error';
  }
}

/** Stops notifications for this phone (used on sign-out and when the user turns them off). */
export async function disablePush(): Promise<void> {
  const token = await getStoredPushToken();
  if (!token) return;
  try {
    await call(() => api.unregisterPushToken(token));
  } catch {
    // Not fatal: the backend also deletes tokens that Expo reports as dead.
  }
  await setStoredPushToken(null);
}

export async function isPushPermissionGranted(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).status === 'granted';
  } catch {
    return false;
  }
}
