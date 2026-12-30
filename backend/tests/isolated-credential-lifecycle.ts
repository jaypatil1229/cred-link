import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { agent } from '../src/veramo/agent.js';

const rest = new URL(process.env.CREDLINK_FIXTURE_POSTGREST ?? '');
assert.equal(rest.hostname, '127.0.0.1', 'Fixture database must be loopback-only');
const db = async (path: string, body?: unknown, method = 'POST') => {
  const response = await fetch(new URL(path, rest), body === undefined ? {} : {
    method,
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  assert.ok(response.ok, 'Fixture PostgREST ' + response.status + ' ' + path + ': ' + await response.clone().text());
  return body === undefined ? response.json() : undefined;
};
assert.deepEqual(await db('/credlink_lifecycle_fixture?select=label'), [{ label: 'disposable-credential-lifecycle' }]);

const identity = await agent.didManagerCreate({ provider: 'did:key', kms: 'local' });
const actors = [
  { id: randomUUID(), name: 'Dummy issuer operator', role: 'COLLEGE', token: randomUUID() },
  { id: randomUUID(), name: 'Dummy holder', role: 'CITIZEN', token: randomUUID() },
  { id: randomUUID(), name: 'Dummy requester', role: 'BANK', token: randomUUID() },
  { id: randomUUID(), name: 'Dummy unrelated requester', role: 'BANK', token: randomUUID() },
  { id: randomUUID(), name: 'Dummy administrator', role: 'ADMIN', token: randomUUID() },
];
const [issuer, holder, requester, stranger, admin] = actors;
const issuerOrg = randomUUID();
const requesterOrg = randomUUID();
const strangerOrg = randomUUID();
const credentialClaims = { degree: 'Dummy degree', grade: 'Private dummy grade' };

const authAndData = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/auth/v1/user') {
      const actor = actors.find((candidate) => request.headers.authorization === 'Bearer ' + candidate.token);
      response.writeHead(actor ? 200 : 401, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(actor ? { id: actor.id, email: actor.id + '@example.test', aud: 'authenticated' } : { message: 'Fixture actor missing' }));
      return;
    }
    assert.ok(url.pathname.startsWith('/rest/v1/'));
    const target = new URL(url.pathname.slice('/rest/v1'.length) + url.search, rest);
    const headers = new Headers();
    for (const name of ['accept', 'content-type', 'prefer', 'range']) {
      const value = request.headers[name];
      if (typeof value === 'string') headers.set(name, value);
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const upstream = await fetch(target, {
      method: request.method, headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const outgoing: Record<string, string> = {};
    for (const name of ['content-type', 'content-range']) {
      const value = upstream.headers.get(name);
      if (value) outgoing[name] = value;
    }
    response.writeHead(upstream.status, outgoing);
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    response.writeHead(502);
    response.end();
  }
}).listen(0, '127.0.0.1');
await once(authAndData, 'listening');
const fixtureAddress = authAndData.address();
assert.ok(fixtureAddress && typeof fixtureAddress === 'object');
Object.assign(process.env, {
  SUPABASE_URL: 'http://127.0.0.1:' + fixtureAddress.port,
  SUPABASE_PUBLISHABLE_KEY: 'local-lifecycle-publishable',
  SUPABASE_SECRET_KEY: 'local-lifecycle-service',
  ISSUER_DID: identity.did,
  ISSUER_KEY_ID: 'unused-fixture-key',
  ISSUER_PRIVATE_KEY_HEX: 'unused-fixture-value',
  ISSUER_DB_SYNC: 'off',
  NODE_ENV: 'test',
});

const app = (await import('../src/app.js')).default;
const api = app.listen(0, '127.0.0.1');
await once(api, 'listening');
const apiAddress = api.address();
assert.ok(apiAddress && typeof apiAddress === 'object');
const origin = 'http://127.0.0.1:' + apiAddress.port;
let passes = 0;
function pass(label: string) {
  passes++;
  console.log('PASS ' + label);
}
async function call(actor: typeof holder, path: string, status: number, body?: unknown) {
  const response = await fetch(origin + '/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + actor.token, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, status, path + ': ' + JSON.stringify(payload).slice(0, 240));
  return payload.data;
}

try {
  await db('/lifecycle_users', actors.map(({ id }) => ({ id })));
  await db('/profiles', actors.map(({ id, name, role }) => ({ id, full_name: name, role, email: id + '@example.test' })));
  await db('/organizations', [
    { id: issuerOrg, name: 'Independent Dummy College', code: 'ISOLATED-COLLEGE', domain: 'college', did: identity.did, verification_status: 'APPROVED', is_issuer: true, authorized_credential_types: ['Dummy degree'] },
    { id: requesterOrg, name: 'Dummy Bank', code: 'ISOLATED-BANK', domain: 'bank', did: 'did:example:requester', verification_status: 'APPROVED', is_issuer: false, authorized_credential_types: [] },
    { id: strangerOrg, name: 'Other Dummy Bank', code: 'OTHER-ISOLATED-BANK', domain: 'bank', did: 'did:example:stranger', verification_status: 'APPROVED', is_issuer: false, authorized_credential_types: [] },
  ]);
  await db('/organization_members', [
    { user_id: issuer.id, organization_id: issuerOrg, member_role: 'ISSUER' },
    { user_id: requester.id, organization_id: requesterOrg, member_role: 'VERIFIER' },
    { user_id: stranger.id, organization_id: strangerOrg, member_role: 'VERIFIER' },
  ]);
  await db('/trust_registry', { organization_id: issuerOrg, issuer_identifier: identity.did, trust_status: 'VERIFIED', verification_metadata: { accredited_for: 'education' } });

  const issuance = {
    subjectId: holder.id, issuerOrgId: issuerOrg, domain: 'education',
    credentialType: 'Dummy degree', title: 'Dummy degree credential', claims: credentialClaims,
  };
  await call(stranger, 'credentials', 403, issuance);
  await call(issuer, 'credentials', 403, { ...issuance, credentialType: 'Unapproved type' });
  const issued = await call(issuer, 'credentials', 201, issuance);
  assert.equal(issued.issuerDid, identity.did);
  assert.equal(issued.subjectId, holder.id);
  assert.equal(issued.jwt.split('.').length, 3);
  pass('authorized issuer signs with the isolated DID; foreign and unaccredited issuers cannot issue');

  const credentialPath = 'credentials/' + issued.id;
  const owned = await call(holder, credentialPath, 200);
  assert.deepEqual(owned.claims, credentialClaims);
  assert.equal(owned.issuerSignature, issued.jwt);
  await call(requester, credentialPath, 403);
  await call(stranger, credentialPath, 403);
  pass('owner sees full credential; unrelated readers cannot access it');

  const requestConsent = (purpose: string) => call(requester, 'consents/request', 201, {
    citizenId: holder.id, credentialId: issued.id, requestingOrgId: requesterOrg,
    domain: 'education', purpose, requestedClaims: ['degree', 'grade'],
  });
  const consent = await requestConsent('Isolated credential verification');
  const sharing = { consentId: consent.id, credentialId: issued.id, requestingOrgId: requesterOrg };
  assert.equal(consent.status, 'PENDING');
  const ownerDetail = await call(holder, 'consents/' + consent.id, 200);
  assert.deepEqual(ownerDetail.credential.claims, credentialClaims);
  const requesterDetail = await call(requester, 'consents/' + consent.id, 200);
  assert.equal(Object.hasOwn(requesterDetail.credential, 'claims'), false);
  await call(stranger, 'consents/' + consent.id, 403);
  await call(requester, 'consents/share-access', 403, sharing);
  pass('pending consent exposes claims only to its holder');

  const approvalPath = 'consents/' + consent.id + '/respond';
  await call(requester, approvalPath, 403, { action: 'APPROVE', approvedClaims: ['degree'] });
  for (const approvedClaims of [[], ['all'], ['unknown']]) {
    await call(holder, approvalPath, 400, { action: 'APPROVE', approvedClaims });
  }
  const approved = await call(holder, approvalPath, 200, { action: 'APPROVE', approvedClaims: ['degree'] });
  assert.equal(approved.status, 'APPROVED');
  assert.deepEqual(approved.approvedClaims, ['degree']);
  pass('only the holder can approve; empty, wildcard-only and unknown approvals are rejected');

  const subset = { degree: credentialClaims.degree };
  const shared = await call(requester, 'consents/share-access', 200, sharing);
  assert.deepEqual(shared.sharedClaims, subset);
  assert.equal(shared.consentId, consent.id);
  assert.equal(Object.hasOwn(shared, 'issuerSignature'), false);
  assert.equal(Object.hasOwn(shared, 'qrPayload'), false);
  await call(admin, 'consents/share-access', 403, sharing);
  await call(stranger, 'consents/share-access', 403, sharing);
  await call(requester, 'consents/share-access', 400, { credentialId: issued.id, requestingOrgId: requesterOrg });
  await call(requester, 'consents/share-access', 403, { ...sharing, credentialId: randomUUID() });
  const pendingAlternative = await requestConsent('This specific consent remains pending');
  await call(requester, 'consents/share-access', 403, { ...sharing, consentId: pendingAlternative.id });
  const requesterCredential = await call(requester, credentialPath, 200);
  assert.deepEqual(requesterCredential.claims, subset);
  assert.equal(requesterCredential.issuerSignature, null);
  assert.equal(requesterCredential.qrPayload, null);
  const requesterList = await call(requester, 'credentials?limit=10', 200);
  const listed = requesterList.credentials.find((record: { id: string }) => record.id === issued.id);
  assert.deepEqual(listed.claims, subset);
  assert.equal(listed.issuerSignature, null);
  assert.equal(listed.qrPayload, null);
  pass('approved sharing, list and detail expose only the approved subset without a JWT or QR');

  const verifyPath = 'verification/verify-credential';
  const basic = await call(stranger, verifyPath, 200, { credentialId: issued.id });
  assert.equal(basic.verified, true);
  assert.equal(basic.cryptographicCheck.signatureValid, true);
  assert.deepEqual(basic.allowedClaims, {});
  const wrongOrganization = await call(stranger, verifyPath, 200, {
    credentialId: issued.id, consentId: consent.id, verifierOrgId: strangerOrg,
  });
  assert.equal(wrongOrganization.verified, false);
  const scopedVerify = { credentialId: issued.id, consentId: consent.id, verifierOrgId: requesterOrg };
  const verified = await call(requester, verifyPath, 200, scopedVerify);
  assert.equal(verified.verified, true, verified.reason ?? 'Expected approved verification');
  assert.equal(verified.cryptographicCheck.signatureValid, true);
  assert.deepEqual(verified.allowedClaims, subset);
  assert.equal(verified.consentDetails.status, 'CONSUMED');
  const replay = await call(requester, verifyPath, 200, scopedVerify);
  assert.equal(replay.verified, false);
  await call(requester, 'consents/share-access', 403, sharing);
  pass('real signature verifies; basic verification releases no claims and consent cannot be replayed');

  const secondConsent = await requestConsent('Isolated check after credential revocation');
  await call(holder, 'consents/' + secondConsent.id + '/respond', 200, { action: 'APPROVE', approvedClaims: ['degree'] });
  const secondShare = { ...sharing, consentId: secondConsent.id };
  const beforeRevocation = await call(requester, 'consents/share-access', 200, secondShare);
  assert.deepEqual(beforeRevocation.sharedClaims, subset);
  await call(requester, 'consents/share-access', 403, sharing);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  await db('/consents?id=eq.' + secondConsent.id, { expires_at: yesterday }, 'PATCH');
  await call(requester, 'consents/share-access', 403, secondShare);
  await db('/consents?id=eq.' + secondConsent.id, { expires_at: null }, 'PATCH');
  await db('/credentials?id=eq.' + issued.id, { expiration_date: yesterday }, 'PATCH');
  await call(requester, 'consents/share-access', 403, secondShare);
  await db('/credentials?id=eq.' + issued.id, { expiration_date: null }, 'PATCH');
  await call(holder, 'consents/' + pendingAlternative.id + '/respond', 200, { action: 'APPROVE', approvedClaims: ['grade'] });
  await call(holder, 'consents/' + pendingAlternative.id + '/revoke', 200, {});
  await call(requester, 'consents/share-access', 403, { ...sharing, consentId: pendingAlternative.id });
  pass('expired credentials and expired, revoked or consumed approvals cannot disclose through another approval');
  await call(stranger, credentialPath + '/revoke', 403, { reason: 'Not an issuer' });
  const revoked = await call(issuer, credentialPath + '/revoke', 200, { reason: 'Isolated revocation test' });
  assert.equal(revoked.status, 'REVOKED');
  const rejected = await call(requester, verifyPath, 200, {
    credentialId: issued.id, consentId: secondConsent.id, verifierOrgId: requesterOrg,
  });
  assert.equal(rejected.verified, false);
  assert.equal(rejected.lifecycleCheck.isRevoked, true);
  await call(requester, 'consents/share-access', 403, secondShare);
  await call(requester, credentialPath, 403);
  const afterRevocation = await call(requester, 'credentials?limit=10', 200);
  assert.ok(!afterRevocation.credentials.some((record: { id: string }) => record.id === issued.id));
  assert.equal((await call(holder, credentialPath, 200)).status, 'REVOKED');
  const audit = await call(admin, 'audit-logs?limit=50', 200);
  for (const eventType of ['CREDENTIAL_ISSUED', 'CONSENT_GRANTED', 'VERIFICATION_REQUESTED', 'CREDENTIAL_REVOKED']) {
    assert.ok(audit.logs.some((row: { eventType: string }) => row.eventType === eventType));
  }
  pass('only the issuer can revoke; subsequent verification reports revocation and audit rows persist');

  console.log(passes + ' lifecycle groups passed');
} finally {
  await new Promise<void>((resolve) => api.close(() => resolve()));
  await new Promise<void>((resolve) => authAndData.close(() => resolve()));
}
