import { confirmWithBiometrics } from './biometric';
import { confirmDialog, notice } from './dialog';

/**
 * Runs the "prove it's you" step before a sensitive action.
 * Returns true when the action may continue.
 *
 *  - fingerprint / face / PIN OK        -> true
 *  - user cancelled                     -> false (silently)
 *  - too many failed attempts           -> false + explanation
 *  - phone has NO screen lock at all    -> asks for an explicit in-app confirmation
 */
export async function authorizeSensitiveAction(reason: string): Promise<boolean> {
  const result = await confirmWithBiometrics(reason);
  if (result.ok) return true;

  switch (result.reason) {
    case 'cancelled':
      return false;
    case 'locked':
      notice('Too many attempts', 'Biometrics are temporarily locked. Use your phone PIN or try again in a moment.');
      return false;
    case 'unavailable':
      return confirmDialog(
        'No screen lock set up',
        'Your phone has no fingerprint, face or PIN protection, so we cannot verify it is you. Set a screen lock in your phone settings to protect your records. Continue anyway?',
        'Continue',
        true
      );
    default:
      notice('Could not verify', 'We could not confirm it is you. Please try again.');
      return false;
  }
}
