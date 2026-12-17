import type { ShareRedeemResult } from '@credlink/api-client';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleX, ScanLine } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { api, call, errorMessage } from '../../../src/api';
import { useAuth } from '../../../src/auth/AuthContext';
import { ScanResult } from '../../../src/components/ScanResult';
import { Button, EmptyState, LoadingBlock, Screen } from '../../../src/components/ui';
import { isStaff } from '../../../src/format';
import { parseToken } from '../../../src/qr';
import { colors } from '../../../src/theme';

/**
 * Opened when a verifier scans a CredLink QR with the PHONE'S OWN camera app
 * (credlink://verify/<secret>). Same result as scanning inside the app.
 */
export default function VerifyFromLink() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { user } = useAuth();
  const [result, setResult] = useState<ShareRedeemResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !isStaff(user)) return;
    started.current = true;
    const secret = parseToken(`credlink://verify/${token}`);
    if (!secret) {
      setError('This is not a CredLink QR code.');
      return;
    }
    call(() => api.redeemShare(secret))
      .then((res) => (res.data ? setResult(res.data) : setError('No result was returned.')))
      .catch((err) => setError(errorMessage(err)));
  }, [token, user]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!isStaff(user)) {
    return (
      <Screen>
        <EmptyState
          icon={<ScanLine size={20} color={colors.ink500} />}
          title="Only verifiers can open this code"
          description="This QR code is meant to be scanned by an approved organization. Your own records are shared from Credentials, using Share by QR code."
          action={<Button label="Go to overview" variant="secondary" onPress={leave} />}
        />
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen>
        <EmptyState icon={<CircleX size={20} color={colors.danger700} />} title="This code could not be used" description={error} action={<Button label="Back" onPress={leave} />} />
      </Screen>
    );
  }
  if (!result) return <Screen><LoadingBlock rows={3} /></Screen>;
  return <ScanResult result={result} onAgain={() => router.replace('/scan')} />;
}
