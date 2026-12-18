import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export interface BiometricCapability {
  /** The phone can ask the user to prove who they are (biometrics or screen lock). */
  canAuthenticate: boolean;
  /** Real biometrics (fingerprint / face) are enrolled, not just a PIN. */
  hasBiometrics: boolean;
  /** Friendly name for buttons: "Fingerprint", "Face ID", "Biometrics", "Screen lock". */
  label: string;
  /** Sentence fragment that names every way the user can unlock: "fingerprint or screen lock". */
  methodText: string;
}

/**
 * True while WE are showing a system prompt. The lock screen uses this so the prompt
 * itself (which can briefly push the app to the background) never re-locks the app.
 */
let busy = false;
export const isBiometricBusy = (): boolean => busy;

export async function getCapability(): Promise<BiometricCapability> {
  const [hasHardware, enrolled, level, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.getEnrolledLevelAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);

  const hasBiometrics = hasHardware && enrolled;
  const hasScreenLock = level !== LocalAuthentication.SecurityLevel.NONE;

  let label = 'Screen lock';
  if (hasBiometrics) {
    const T = LocalAuthentication.AuthenticationType;
    if (types.includes(T.FACIAL_RECOGNITION) && Platform.OS === 'ios') label = 'Face ID';
    else if (types.includes(T.FINGERPRINT) && Platform.OS === 'ios') label = 'Touch ID';
    else if (types.includes(T.FINGERPRINT)) label = 'Fingerprint';
    else label = 'Biometrics';
  }

  // Phones without a sensor, or with no fingerprint enrolled, fall back to the screen lock
  // (PIN, pattern or password). The system dialog handles that switch.
  const methodText = hasBiometrics ? `${label.toLowerCase()} or screen lock` : 'screen lock';
  return { canAuthenticate: hasBiometrics || hasScreenLock, hasBiometrics, label, methodText };
}

export type ConfirmResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'failed' | 'locked' | 'unavailable' };

/**
 * Asks the user to prove it is really them (fingerprint / face).
 * If they have no biometrics enrolled, the phone's PIN / pattern is accepted instead.
 * If the phone has no screen lock at all, returns 'unavailable' and the caller decides.
 *
 * IMPORTANT: this is a LOCAL check. It protects against someone picking up an unlocked
 * phone. It does not give the server cryptographic proof (see the plan, Phase 2).
 */
export async function confirmWithBiometrics(reason: string): Promise<ConfirmResult> {
  const cap = await getCapability();
  if (!cap.canAuthenticate) return { ok: false, reason: 'unavailable' };

  busy = true;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Cancel',
      // Allow the phone PIN as a fallback after failed attempts.
      disableDeviceFallback: false,
      // Android: for sensitive actions accept only Class 3 ("strong") biometrics.
      biometricsSecurityLevel: 'strong',
    });
    if (result.success) return { ok: true };

    switch (result.error) {
      case 'user_cancel':
      case 'system_cancel':
      case 'app_cancel':
        return { ok: false, reason: 'cancelled' };
      case 'lockout':
        return { ok: false, reason: 'locked' };
      case 'not_enrolled':
      case 'not_available':
        return { ok: false, reason: 'unavailable' };
      default:
        return { ok: false, reason: 'failed' };
    }
  } finally {
    // Small delay: AppState "active" can arrive just after the prompt closes.
    setTimeout(() => {
      busy = false;
    }, 800);
  }
}
