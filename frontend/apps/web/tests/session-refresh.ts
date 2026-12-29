// Regression tests for session refresh coordination.
// Covers: concurrent 401 coalescing, expired access cookie handling, refresh-token
// rotation, and refresh failure. Runs via `node --experimental-strip-types`.
import assert from 'node:assert/strict';

import {
  backendRefreshExchange,
  createRefreshCoordinator,
  type RefreshExchange,
  type SessionTokens,
} from '../lib/server/session-refresh.ts';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

await test('concurrent refreshes for the same token exchange exactly once', async () => {
  let calls = 0;
  const gate = deferred<SessionTokens | null>();
  const exchange: RefreshExchange = async (token) => {
    calls++;
    assert.equal(token, 'refresh-A');
    return gate.promise;
  };
  const coordinator = createRefreshCoordinator(exchange);
  const pending = Promise.all([
    coordinator.refresh('refresh-A'),
    coordinator.refresh('refresh-A'),
    coordinator.refresh('refresh-A'),
    coordinator.refresh('refresh-A'),
  ]);
  await Promise.resolve();
  gate.resolve({ accessToken: 'access-2', refreshToken: 'refresh-B', expiresAt: null });
  const all = await pending;

  assert.equal(calls, 1, 'exchange must be called once for concurrent callers');
  for (const tokens of all) {
    assert.equal(tokens?.accessToken, 'access-2');
    assert.equal(tokens?.refreshToken, 'refresh-B');
  }
});

await test('a late request carrying the just-rotated token reuses the rotated session', async () => {
  let calls = 0;
  const exchange: RefreshExchange = async () => {
    calls++;
    return { accessToken: 'access-2', refreshToken: 'refresh-B', expiresAt: null };
  };
  const coordinator = createRefreshCoordinator(exchange, { rotationTtlMs: 60_000 });

  const first = await coordinator.refresh('refresh-A');
  // Second caller arrives after the first exchange completed (its response has not
  // reached the browser yet) still holding refresh-A.
  const late = await coordinator.refresh('refresh-A');

  assert.equal(calls, 1, 'late duplicate must not trigger a second exchange');
  assert.equal(late?.accessToken, first?.accessToken);
  assert.equal(late?.refreshToken, 'refresh-B');
});

await test('remembered rotation expires after its TTL', async () => {
  let calls = 0;
  let clock = 1_000;
  const exchange: RefreshExchange = async () => {
    calls++;
    return { accessToken: `access-${calls}`, refreshToken: `refresh-${calls}`, expiresAt: null };
  };
  const coordinator = createRefreshCoordinator(exchange, {
    rotationTtlMs: 30_000,
    now: () => clock,
  });

  await coordinator.refresh('refresh-A');
  assert.equal(calls, 1);
  clock += 30_001;
  await coordinator.refresh('refresh-A');
  assert.equal(calls, 2, 'expired remembered rotation must not be reused');
});

await test('a failed refresh returns null and is not cached', async () => {
  let calls = 0;
  const exchange: RefreshExchange = async () => {
    calls++;
    return calls === 1 ? null : { accessToken: 'access-2', refreshToken: 'refresh-B', expiresAt: null };
  };
  const coordinator = createRefreshCoordinator(exchange);

  const first = await coordinator.refresh('refresh-A');
  assert.equal(first, null);
  // A later retry with the same token is attempted again (failure is not remembered).
  const second = await coordinator.refresh('refresh-A');
  assert.equal(calls, 2);
  assert.equal(second?.accessToken, 'access-2');
});

await test('a thrown exchange is treated as failure (null), never an unhandled rejection', async () => {
  const coordinator = createRefreshCoordinator(async () => {
    throw new Error('network down');
  });
  const result = await coordinator.refresh('refresh-A');
  assert.equal(result, null);
});

await test('different refresh tokens do not block or share each other', async () => {
  const calls: string[] = [];
  const exchange: RefreshExchange = async (token) => {
    calls.push(token);
    return { accessToken: `access-${token}`, refreshToken: `next-${token}`, expiresAt: null };
  };
  const coordinator = createRefreshCoordinator(exchange);
  const [a, b] = await Promise.all([coordinator.refresh('A'), coordinator.refresh('B')]);
  assert.deepEqual(calls.sort(), ['A', 'B']);
  assert.equal(a?.accessToken, 'access-A');
  assert.equal(b?.accessToken, 'access-B');
});

await test('backendRefreshExchange maps the backend session and fails closed', async () => {
  const encoder = new TextEncoder();
  const okBody = JSON.stringify({
    success: true,
    data: { session: { access_token: 'new-access', refresh_token: 'new-refresh', expires_at: 1_900_000_000 } },
  });
  const okFetch = (async () =>
    new Response(encoder.encode(okBody), { status: 200, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;

  const exchangeOk = backendRefreshExchange('http://backend.test', okFetch);
  const tokens = await exchangeOk('old-refresh');
  assert.deepEqual(tokens, { accessToken: 'new-access', refreshToken: 'new-refresh', expiresAt: 1_900_000_000 });

  const rejectedFetch = (async () =>
    new Response(encoder.encode(JSON.stringify({ success: false, error: 'Invalid refresh token' })), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    })) as unknown as typeof fetch;
  const exchangeRejected = backendRefreshExchange('http://backend.test', rejectedFetch);
  assert.equal(await exchangeRejected('old-refresh'), null);

  const throwingFetch = (async () => {
    throw new Error('ECONNREFUSED');
  }) as unknown as typeof fetch;
  const exchangeThrown = backendRefreshExchange('http://backend.test', throwingFetch);
  assert.equal(await exchangeThrown('old-refresh'), null);
});

console.log(`\n${passed}/${passed + failed} session-refresh checks passed`);
if (failed > 0) process.exit(1);
