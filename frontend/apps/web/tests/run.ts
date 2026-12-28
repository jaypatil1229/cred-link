// Lightweight unit checks for the credential logic shared across the portal.
// Runs with `node --experimental-strip-types --no-warnings tests/run.ts`.
// Pure modules only: type-only `@/` imports are stripped by Node's type stripper.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { claimEntries, claimLabel, claimValue } from '../lib/claims.ts';
import { displayName, formatDateTime, formatRelative, truncateId } from '../lib/format.ts';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

test('claimLabel applies overrides and splits camelCase', () => {
  assert.equal(claimLabel('gpa'), 'GPA');
  assert.equal(claimLabel('graduationDate'), 'Graduation Date');
  assert.equal(claimLabel('employee_id'), 'Employee id');
});

test('claimValue renders primitives, arrays and empty values', () => {
  assert.equal(claimValue(null), 'Not provided');
  assert.equal(claimValue(true), 'Yes');
  assert.equal(claimValue(['a', 'b']), 'a, b');
  assert.equal(claimValue(42), '42');
});

test('claimEntries handles record, array and empty input', () => {
  assert.deepEqual(claimEntries(null), []);
  const entries = claimEntries({ award: 'BSc', verified: true });
  assert.equal(entries.length, 2);
  assert.equal(entries[1].label, 'Verified');
  assert.equal(entries[1].value, 'Yes');
});

test('formatDateTime handles missing and invalid input', () => {
  assert.equal(formatDateTime(null), 'Not recorded');
  assert.equal(formatDateTime('not-a-date'), 'Not recorded');
  assert.equal(formatDateTime('2026-05-15T10:00:00.000Z'), '15 May 2026, 10:00');
});

test('formatRelative is anchored to the supplied now', () => {
  const now = new Date('2026-10-01T12:00:00.000Z');
  assert.equal(formatRelative('2026-10-01T11:59:30.000Z', now), 'Just now');
  assert.equal(formatRelative('2026-10-01T11:00:00.000Z', now), '1 hour ago');
  assert.equal(formatRelative('2026-10-02T12:00:00.000Z', now), 'In 1 day');
});

test('truncateId keeps a head and tail', () => {
  assert.equal(truncateId(null), 'Not assigned');
  assert.equal(truncateId('short'), 'short');
  assert.equal(truncateId('1234567890abcdef', 4, 2), '1234\u2026ef');
});

test('displayName falls back for blank names', () => {
  assert.equal(displayName('  '), 'Unnamed record');
  assert.equal(displayName('Ada'), 'Ada');
});

console.log(`\n${passed}/${passed + failed} checks passed`);
if (failed > 0) process.exit(1);

// The session-refresh suite is async and lives in its own file so it can also
// run standalone. Spawn it as a child process so both suites report together.
const here = path.dirname(fileURLToPath(import.meta.url));
const child = spawnSync(
  process.execPath,
  ['--experimental-strip-types', '--no-warnings', path.join(here, 'session-refresh.ts')],
  { stdio: 'inherit' },
);
if (child.status !== 0) process.exit(child.status ?? 1);
