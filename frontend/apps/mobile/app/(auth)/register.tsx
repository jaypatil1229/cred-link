import { Link } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '../../src/api';
import { useAuth } from '../../src/auth/AuthContext';
import { AuthShell } from '../../src/components/AuthShell';
import { Banner, Button, Field, T } from '../../src/components/ui';
import { colors, fonts } from '../../src/theme';

export default function Register() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit() {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name as it appears on your documents.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 6) next.password = 'Use at least 6 characters.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    setError(null);
    try {
      await register({ fullName, email, password, phone });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell
      panelTitle="Your records, in your control."
      panelPoints={[
        'Institutions issue records to your account.',
        'Nothing is shared without your approval.',
        'You can withdraw an approval at any time.',
      ]}
      title="Create your account"
      description="Citizen accounts hold your records and decide who can see them."
      footer={
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <T v="ui" color={colors.ink600}>Already have an account?</T>
          <Link href="/login" style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.forest700 }}>Sign in</Link>
        </View>
      }
    >
      <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" error={errors.fullName} />
      <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" error={errors.email} />
      <Field label="Phone number" optional value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={errors.password} />
      {error ? <Banner tone="danger" title="We could not create the account.">{error}</Banner> : null}
      <Button label="Create account" onPress={submit} loading={busy} />
      <Link href="/health-check" style={{ alignSelf: 'center', fontFamily: fonts.semibold, fontSize: 14, color: colors.forest700 }}>
        Test backend connection
      </Link>
    </AuthShell>
  );
}
