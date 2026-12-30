import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';

test('a dummy holder registers, receives consent dispatch, and unregisters a fixture push token', async () => {
  const owner = 'local-dummy-holder';
  const stranger = 'local-unrelated-holder';
  const token = 'ExpoPushToken[isolated-fixture-only]';
  const consentId = '10000000-0000-4000-8000-000000000001';
  const liveFetch = globalThis.fetch;
  const deliveries: unknown[] = [];
  let registered: { user_id: string; expo_push_token: string } | undefined;
  const fixture = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const send = (body: unknown) => {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(body));
    };
    if (url.pathname === '/auth/v1/user') {
      const id = request.headers.authorization?.slice('Bearer '.length);
      if (id !== owner && id !== stranger) {
        response.statusCode = 401;
        return send({ message: 'Unknown fixture user' });
      }
      return send({ id, email: id + '@example.test', aud: 'authenticated' });
    }
    if (url.pathname.endsWith('/profiles')) {
      const id = url.searchParams.get('id')?.slice(3);
      return send({ id, role: 'CITIZEN', full_name: 'Dummy holder', account_status: 'ACTIVE' });
    }
    if (url.pathname.endsWith('/organization_members')) return send([]);
    if (url.pathname.endsWith('/push_tokens')) {
      if (request.method === 'POST') {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        registered = JSON.parse(Buffer.concat(chunks).toString());
        return send(null);
      }
      const user = url.searchParams.get('user_id')?.slice(3);
      if (request.method === 'DELETE') {
        if (registered?.user_id === user && url.searchParams.get('expo_push_token') === 'eq.' + token) {
          registered = undefined;
        }
        return send(null);
      }
      return send(registered?.user_id === user ? [{ expo_push_token: registered.expo_push_token }] : []);
    }
    response.statusCode = 404;
    return send({ message: 'Unexpected fixture path' });
  }).listen(0, '127.0.0.1');
  await once(fixture, 'listening');
  const fixtureAddress = fixture.address();
  assert.ok(fixtureAddress && typeof fixtureAddress === 'object');
  Object.assign(process.env, {
    SUPABASE_URL: 'http://127.0.0.1:' + fixtureAddress.port,
    SUPABASE_PUBLISHABLE_KEY: 'fixture-publishable',
    SUPABASE_SECRET_KEY: 'fixture-service',
    ISSUER_DID: 'unused-fixture-did',
    ISSUER_KEY_ID: 'unused-fixture-key',
    ISSUER_PRIVATE_KEY_HEX: 'unused-fixture-value',
    NODE_ENV: 'test',
  });

  globalThis.fetch = async (input, init) => {
    const target = new URL(input instanceof Request ? input.url : String(input));
    if (target.href === 'https://exp.host/--/api/v2/push/send') {
      deliveries.push(...JSON.parse(String(init?.body)));
      return Response.json({ data: [{ status: 'ok', id: 'fixture-ticket' }] });
    }
    assert.equal(target.hostname, '127.0.0.1', 'No external service is used by the fixture');
    return liveFetch(input, init);
  };

  const { default: app } = await import('../src/app.js');
  const { pushService } = await import('../src/services/push.service.js');
  const api = app.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const address = api.address();
  assert.ok(address && typeof address === 'object');
  const request = (method: 'POST' | 'DELETE', bearer?: string) => fetch(
    'http://127.0.0.1:' + address.port + '/api/push-tokens',
    {
      method,
      headers: { 'Content-Type': 'application/json', ...(bearer && { Authorization: 'Bearer ' + bearer }) },
      body: JSON.stringify({ token, platform: 'android' }),
    },
  );

  try {
    assert.equal((await request('POST')).status, 401);
    assert.equal((await request('POST', owner)).status, 201);
    assert.equal(registered?.user_id, owner);
    assert.equal((await request('DELETE', stranger)).status, 200);
    assert.equal(registered?.user_id, owner);

    await pushService.notifyConsentRequest(owner, 'Dummy QA Bank', consentId);
    assert.deepEqual(deliveries, [{
      to: token,
      sound: 'default',
      title: 'New data request',
      body: 'Dummy QA Bank is asking for your approval. Open CredLink to review.',
      data: { type: 'consent_request', consentId },
      channelId: 'consent-requests',
    }]);

    assert.equal((await request('DELETE', owner)).status, 200);
    assert.equal(registered, undefined);
    await pushService.notifyConsentRequest(owner, 'Dummy QA Bank', consentId);
    assert.equal(deliveries.length, 1);
  } finally {
    globalThis.fetch = liveFetch;
    await new Promise<void>((resolve) => api.close(() => resolve()));
    await new Promise<void>((resolve) => fixture.close(() => resolve()));
  }
});
