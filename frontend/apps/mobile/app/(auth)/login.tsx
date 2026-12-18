import { Link } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '../../src/api';
import { useAuth } from '../../src/auth/AuthContext';
import { AuthShell } from '../../src/components/AuthShell';
import { Banner, Button, Field, T } from '../../src/components/ui';
import { colors, fonts } from '../../src/theme';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      // The root layout switches to the app once the session starts.
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell
      panelTitle="Proof that with you."
      panelPoints={[
        'An institution issues and signs your record.',
        'You decide who may read it, and which parts.',
        'A verifier checks the proof, and every step is recorded.',
      ]}
      title="Open your records"
      description="Sign in with your CredLink account."
      footer={
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <T v="ui" color={colors.ink600}>New to CredLink?</T>
          <Link href="/register" style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.forest700 }}>Create an account</Link>
        </View>
      }
    >
      <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={submit} />
      {error ? <Banner tone="danger" title="Sign-in failed.">{error}</Banner> : null}
      <Button label="Sign in" onPress={submit} loading={busy} />
      <Link href="/health-check" style={{ alignSelf: 'center', fontFamily: fonts.semibold, fontSize: 14, color: colors.forest700 }}>
        Test backend connection
      </Link>
    </AuthShell>
  );
}
