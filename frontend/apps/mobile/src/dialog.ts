import { Alert } from 'react-native';

/** Alert.alert as a promise: resolves true if the user taps the confirm button. */
export function confirmDialog(title: string, message: string, confirmLabel: string, destructive = false): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

export function notice(title: string, message: string): void {
  Alert.alert(title, message);
}
