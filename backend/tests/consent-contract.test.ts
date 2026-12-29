import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';

test('consent service returns owner values and requires an explicit valid approval', async () => {
  const consentId = '10000000-0000-4000-8000-000000000001';
  const consent = {
    id: consentId, citizen_id: 'owner', requesting_org_id: 'requester-org',
    credential_id: 'credential', status: 'PENDING', domain: 'education',
    requested_claims: ['degree', 'grade'], approved_claims: [],
    credential: { id: 'credential', title: 'Synthetic credential' },
  };
  const claims = { degree: 'Example degree', grade: 'Example grade', _internal: 'private' };
  let credentialReads = 0;
  let approvals = 0;
  const db = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const json = (value: unknown) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(value));
    };
    if (url.pathname.endsWith('/credentials')) {
      credentialReads++;
      assert.equal(url.searchParams.get('subject_id'), 'eq.owner');
      return json([{ claims }]);
    }
    if (url.pathname.endsWith('/organization_members')) {
      assert.equal(url.searchParams.get('organization_id'), 'eq.requester-org');
      return json(url.searchParams.get('user_id') === 'eq.requester' ? [{ status: 'ACTIVE' }] : []);
    }
    if (url.pathname.endsWith('/consents') && req.method === 'PATCH') {
      assert.equal(url.searchParams.get('status'), 'eq.PENDING');
      assert.equal(url.searchParams.get('citizen_id'), 'eq.owner');
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const update = JSON.parse(Buffer.concat(chunks).toString());
      approvals++;
      return json({ ...consent, ...update });
    }
    if (url.pathname.endsWith('/consents')) return json([consent]);
    return json({});
  });
  db.listen(0, '127.0.0.1');
  await once(db, 'listening');
  try {
    const address = db.address();
    assert.ok(address && typeof address === 'object');
    Object.assign(process.env, {
      SUPABASE_URL: 'http://127.0.0.1:' + address.port,
      SUPABASE_PUBLISHABLE_KEY: 'fixture-publishable',
      SUPABASE_SECRET_KEY: 'fixture-service',
      ISSUER_DID: 'fixture-did',
      ISSUER_KEY_ID: 'fixture-key',
      ISSUER_PRIVATE_KEY_HEX: 'fixture-value',
    });
    const { ConsentService } = await import('../src/services/consent.service.js');
    const service = new ConsentService();
    const actor = (id: string, role = 'CITIZEN') => ({ id, role, fullName: id, email: id + '@example.test' });

    const requester = await service.getConsentById(actor('requester', 'BANK'), consentId);
    assert.equal(Object.hasOwn(requester.credential!, 'claims'), false);
    await assert.rejects(service.getConsentById(actor('other'), consentId), /not authorized/);
    await assert.rejects(service.respondConsent(actor('admin', 'ADMIN'), consentId, { action: 'APPROVE', approvedClaims: ['degree'] }), /Only the citizen/);
    assert.equal(credentialReads, 0);

    const owner = await service.getConsentById(actor('owner'), consentId);
    assert.deepEqual(owner.credential?.claims, { degree: claims.degree, grade: claims.grade });
    for (const approvedClaims of [undefined, [], ['all'], ['unknown'], ['degree', '_internal']]) {
      await assert.rejects(service.respondConsent(actor('owner'), consentId, { action: 'APPROVE', approvedClaims }), /Select at least one/);
    }
    assert.equal(approvals, 0);
    const approved = await service.respondConsent(actor('owner'), consentId, { action: 'APPROVE', approvedClaims: ['degree'] });
    assert.deepEqual(approved.approvedClaims, ['degree']);
    assert.equal(approvals, 1);
  } finally {
    db.close();
  }
});
