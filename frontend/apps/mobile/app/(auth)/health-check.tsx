import { Link } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { resolveApiUrl } from '../../src/config';
import { AuthShell } from '../../src/components/AuthShell';
import { Banner, Button, T } from '../../src/components/ui';
import { colors, fonts } from '../../src/theme';

type HealthResult = {
  status?: string;
  service?: string;
  database?: { status?: string; latencyMs?: number; error?: string };
};

const API_BASE_URL = resolveApiUrl().replace(/\/+$/, '');
const HEALTH_URL = `${API_BASE_URL}/api/health`;

export default function HealthCheck() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HealthResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);

  async function checkHealth() {
    setLoading(true);
    setResult(null);
    setError(null);
    setHttpStatus(null);

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      const request = (async () => {
        const response = await fetch(HEALTH_URL, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        const body = await response.json() as HealthResult;
        return { status: response.status, body };
      })();
      const timedOut = new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new Error('The request timed out after 15 seconds.'));
        }, 15_000);
      });
      const response = await Promise.race([request, timedOut]);
      setHttpStatus(response.status);
      setResult(response.body);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown network error.';
      setError(`${message}\nURL: ${HEALTH_URL}`);
    } finally {
      if (timeout) clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      panelTitle="Let’s check the connection."
      panelPoints={[
        'This sends one read-only request to the backend health endpoint.',
        'It does not create an account or change any data.',
        'The result shows whether the app itself can reach the server.',
      ]}
      title="Backend connection"
      description="Test the same network path the app uses before trying to sign in or register."
      footer={
        <Link href="/login" style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.forest700 }}>
          Back to sign in
        </Link>
      }
    >
      <View style={{ gap: 6 }}>
        <T v="ui" color={colors.ink600}>Backend address</T>
        <T v="mono" selectable>{API_BASE_URL}</T>
      </View>

      <Button label="Test connection" onPress={checkHealth} loading={loading} />

      {result ? (
        <Banner tone={result.status === 'ok' ? 'success' : 'warning'} title={result.status === 'ok' ? 'Backend reachable' : 'Backend responded but is unhealthy'}>
          {`HTTP ${httpStatus} · ${result.service || 'API'} · database: ${result.database?.status || 'unknown'}${result.database?.latencyMs != null ? ` · ${result.database.latencyMs} ms` : ''}${result.database?.error ? ` · ${result.database.error}` : ''}`}
        </Banner>
      ) : null}

      {error ? <Banner tone="danger" title="App could not reach the backend.">{error}</Banner> : null}
    </AuthShell>
  );
}
