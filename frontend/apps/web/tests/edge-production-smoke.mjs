import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';

let exchanges = 0;
let calls = 0;
const backend = createServer(async (request, response) => {
  calls++;
  const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
  response.setHeader('content-type', 'application/json');
  if (pathname === '/api/health') {
    response.end(JSON.stringify({ status: 'ok', database: { status: 'connected' } }));
    return;
  }
  if (pathname === '/api/auth/refresh') {
    exchanges++;
    response.end(JSON.stringify({
      success: true,
      data: { session: { access_token: 'fresh', refresh_token: 'rotated', expires_at: Math.floor(Date.now() / 1000) + 3600 } },
    }));
    return;
  }
  if (pathname === '/api/consents/share-access') {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (request.headers.authorization !== 'Bearer fresh' || body.consentId !== 'fixture-consent') {
      response.statusCode = 403;
      response.end(JSON.stringify({ success: false }));
      return;
    }
    response.end(JSON.stringify({ success: true, data: { ...body, sharedClaims: { degree: 'Dummy degree' } } }));
    return;
  }
  if (request.headers.authorization !== 'Bearer fresh') response.statusCode = 401;
  response.end(JSON.stringify({ success: response.statusCode === 200, data: { user: { id: 'synthetic', role: 'CITIZEN' } } }));
}).listen(0, '127.0.0.1');
await once(backend, 'listening');

const port = 37932;
const origin = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
  env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:' + backend.address().port },
  stdio: ['ignore', 'ignore', 'inherit'],
  windowsHide: true,
});

try {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      await fetch(origin);
      break;
    } catch {
      if (app.exitCode !== null) throw new Error('Next.js exited before it could serve requests');
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  const health = await fetch(origin + '/api/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).database.status, 'connected');
  assert.equal((await fetch(origin + '/api/auth/me')).status, 401);

  for (const area of ['credentials', 'issuers', 'verification']) {
    const detail = await fetch(origin + '/portal/' + area + '/synthetic');
    assert.equal(detail.status, 200, area);
    assert.equal(new URL(detail.url).pathname, '/portal/' + area + '/synthetic');
  }
  assert.equal((await fetch(origin + '/portal/credentials/new')).status, 200);
  assert.equal((await fetch(origin + '/portal/verification/new')).status, 200);

  const responses = await Promise.all(Array.from({ length: 5 }, () => fetch(origin + '/api/proxy/stats/dashboard', {
    headers: { cookie: 'cl_session=expired; cl_refresh=synthetic' },
  })));
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie'), /cl_refresh=rotated/);
  }
  assert.equal(exchanges, 1);

  const bootstrap = await fetch(origin + '/api/auth/me', { headers: { cookie: 'cl_refresh=bootstrap' } });
  assert.equal(bootstrap.status, 200);
  assert.match(bootstrap.headers.get('set-cookie'), /cl_session=fresh/);

  const before = calls;
  const headers = { cookie: 'cl_session=fresh; cl_csrf=synthetic', origin, 'x-csrf-token': 'synthetic' };
  const gate = await fetch(origin + '/api/proxy/consents/share-access', { method: 'POST', headers });
  assert.equal(gate.status, 400);
  const csrf = await fetch(origin + '/api/proxy/consents/batch-request', {
    method: 'POST',
    headers: { ...headers, 'x-csrf-token': 'invalid' },
  });
  assert.equal(csrf.status, 403);
  assert.equal(calls, before);

  const shared = await fetch(origin + '/api/proxy/consents/share-access', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ consentId: 'fixture-consent', credentialId: 'fixture-credential', requestingOrgId: 'fixture-org' }),
  });
  assert.equal(shared.status, 200);
  assert.equal(shared.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual((await shared.json()).data.sharedClaims, { degree: 'Dummy degree' });

  console.log('Edge production smoke passed: health, detail rewrites, protected routes, concurrent refresh, rotation, bootstrap, consent-bound shared claims and CSRF.');
} finally {
  app.kill();
  backend.close();
}
