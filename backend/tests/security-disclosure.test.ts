import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import demoRoutes from '../src/routes/demo.routes.js';
import { demoDashboardData } from '../src/routes/demo.fixtures.js';
import { selectApprovedClaims } from '../src/services/claim-disclosure.js';

const claims = { degree: 'Synthetic degree', grade: 'Synthetic grade', _private: true, id: 'internal' };

test('projects the intersection of requested and explicitly approved claims', () => {
  assert.deepEqual(selectApprovedClaims(claims, ['degree', 'grade'], ['degree']), {
    degree: claims.degree,
  });
});

test('empty, unmatched, malformed and wildcard-only approvals disclose nothing', () => {
  for (const approval of [[], ['unknown'], null, 'degree', ['all']]) {
    assert.deepEqual(selectApprovedClaims(claims, approval, ['all']), {});
  }
});

test('internal fields are excluded even if explicitly named', () => {
  assert.deepEqual(selectApprovedClaims(claims, ['id', '_private'], ['all']), {});
});

test('unauthenticated demo route serves the static fixture payload', async () => {
  const app = express();
  app.use('/api/demo', demoRoutes);
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const response = await fetch(`http://127.0.0.1:${address.port}/api/demo/dashboard`);
    assert.equal(response.status, 200);
    const json = await response.json();
    assert.equal(json.success, true);
    assert.deepEqual(json.data, demoDashboardData());
  } finally {
    server.close();
  }
});
