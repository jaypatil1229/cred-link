# Frontend V2 — Backend Integration Gap Analysis

**Audit date:** 2026-12-25
**Repository HEAD:** `66ce5b3` — "Merge pull request #9 from sahilpatil24/main"
**Working tree:** clean, `main` in sync with `origin/main`
**Scope:** `frontend-v2/` against the backend at HEAD, with `frontend/` (legacy) as a functional reference and `frontend/apps/mobile` as the citizen-facing client.
**Mode:** read-only. No code, dependency, migration, database, or deployment change was made to produce this report.

---

## 0. Executive summary

Frontend V2 is **structurally integrated** — every portal screen reads through one `DataClient` seam, and the seam has a functioning live transport. It is **not yet functionally complete** in five specific areas:

1. **Session recovery is missing.** The backend gained `POST /api/auth/refresh` in the mobile PR, but V2 never calls it. Users are still signed out when the access token expires.
2. **Institution onboarding is only half-built.** Registration creates the account, then explicitly says the organization call "runs in the connected build" — it does not run. `createOrganization` has zero call sites.
3. **Multi-recipient (batch) requests were lost in the redesign.** The legacy verification screen supports Gmail-style multi-citizen dispatch; V2 has no equivalent.
4. **Dashboard statistics are capped and therefore wrong.** V2 requests `limit: 100`, the backend caps at 50, and counts are computed from the returned page.
5. **Two backend capabilities added by the mobile PR have no V2 surface:** short-lived share QR (`/api/shares/*`) and push token registration (`/api/push-tokens`).

The Trustline design system, page structure, and motion are sound and should not be redesigned. Every fix below is additive behind the existing `DataClient` seam.

**Important constraint for contract planning:** the `security/p0-fixes` branch (`5bd0f91`, based on `b4e10cc`) is **not** merged into `origin/main`. The backend on `main` still contains the pre-fix disclosure behaviour. Every proposal in this report is written to remain correct after that branch merges, and none of them depends on reading unapproved data.

---

## 1. Method and evidence base

| Area | What was inspected |
|---|---|
| Frontend V2 routes | All 14 portal pages, 4 marketing pages, login/register, 5 route handlers |
| Data seam | `lib/data/{index,types,live-client,mock-client,normalize}.ts`, `lib/server/{session,backend}.ts` |
| Mobile PR delta | `git diff b4e10cc..HEAD` over `frontend-v2/`, `backend/src/routes`, `backend/src/services` |
| Backend contracts | routes, controllers, services, validators, migrations 001–004 |
| Legacy parity | `frontend/apps/web/src/app/**`, `frontend/packages/api-client/index.ts` |
| Mobile | `frontend/apps/mobile/**` |

**Evidence labels:** *Verified* (read in source), *Inferred* (reasoned, not executed), *Unverified* (needs runtime confirmation).

---

## 2. Architecture as it exists at HEAD

```mermaid
graph TD
  U["Browser (frontend-v2)"] --> P["Next route handlers<br/>/api/auth/* , /api/proxy/*"]
  P -->|Bearer from cl_session cookie| B["Express backend :5000"]
  B --> D[("Supabase Postgres + Auth")]
  B --> V["Veramo agent (Ed25519, did:key)"]
  M["Mobile app (Expo)"] -->|Bearer from SecureStore| B
  L["Legacy web (localStorage)"] -->|Bearer + rewrite| B
```

| Layer | Transport | Session storage | Refresh |
|---|---|---|---|
| Frontend V2 | same-origin proxy, HttpOnly cookie | `cl_session` + `cl_http` CSRF | **none** |
| Mobile | direct HTTPS | SecureStore | **yes** (`POST /api/auth/refresh`) |
| Legacy web | Next rewrite, direct | `localStorage` | none |

The asymmetry is the single largest source of divergence: mobile has session continuity and V2 does not.

---

## 3. Feature-by-feature integration matrix

Legend: **I** integrated · **P** partial · **M** mocked/preview-only · **B** broken · **X** missing · **D** dead code

### 3.1 Authentication and session

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| Sign in | `/login` form | `signIn` | `POST /api/auth/login` | I | `lib/data/live-client.ts:157`, `app/api/auth/login/route.ts:18` |
| Sign out | portal shell | `leave()` → fetch | `POST /api/auth/logout` | I | `lib/demo/demo-provider.tsx:257` |
| Session bootstrap | provider effect | `getMe` | `GET /api/auth/me` | I | `demo-provider.tsx:143-179` |
| Expiry handling | provider | 401 → event | — | P | clears session, no renewal: `lib/data/live-client.ts:126` |
| **Token refresh** | — | — | `POST /api/auth/refresh` | **X** | endpoint `backend/src/routes/auth.routes.ts:12`; no V2 caller |
| Registration | `/register` | `register` | `POST /api/auth/register` | I | `app/register/page.tsx:64` |
| ADMIN downgrade messaging | `/register` result | — | forced CITIZEN | I | `app/register/page.tsx:118-130` |
| CSRF on mutations | proxy | — | double-submit | I | `app/api/proxy/[...path]/route.ts:12-43` |
| Origin check | proxy + auth routes | — | — | I | `lib/server/backend.ts:37` |

### 3.2 Credentials

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| List + filters + pagination | `/portal/credentials` | `listCredentials` | `GET /api/credentials` | I | `app/(portal)/portal/credentials/page.tsx:32` |
| Detail | `/portal/credentials/[id]` | `getCredential` | `GET /api/credentials/:id` | I | `live-client.ts:213` |
| Issue | `/portal/credentials/new` | `issueCredential` | `POST /api/credentials` | I | `live-client.ts:217-228` |
| Revoke | detail → dialog | `revokeCredential` | `POST /api/credentials/:id/revoke` | I | `live-client.ts:231` |
| Issuer/domain authorization display | `/new` blocked panel | — | 403 from service | I | `app/(portal)/portal/credentials/new/page.tsx:103-121` |
| Signature inspection | detail drawer | — | stored JWT | I | `app/(portal)/portal/credentials/[id]/page.tsx:186` |
| Correct/amend credential | disabled button | — | no endpoint | **X** | `credentials/[id]/page.tsx:277` |
| **Counts beyond 50** | dashboard/list | limit 100 | caps at 50 | **B** | see §4.1 |

### 3.3 Consent and sharing

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| List + tabs + pagination | `/portal/verification` | `listConsents` | `GET /api/consents` | I | `verification/page.tsx:36` |
| Detail | `/portal/verification/[id]` | `getConsent` | `GET /api/consents/:id` | I | `verification/[id]/page.tsx:30` |
| New single request | `/portal/verification/new` | `requestConsent` | `POST /api/consents/request` | I | `live-client.ts:267` |
| Manual/reference request | same | `requestConsent` | same | I | `verification/new/page.tsx:22` (`Mode = 'known' \| 'reference'`) |
| Approve/deny subset | detail | `respondConsent` | `POST /api/consents/:id/respond` | I | `verification/[id]/page.tsx:153` |
| Withdraw | detail | `revokeConsent` | `POST /api/consents/:id/revoke` | I | `verification/[id]/page.tsx:180` |
| Request QR (requester → citizen) | detail panel | — | — | I (live only) | `verification/[id]/page.tsx:87,246,258` |
| Claim values hidden pre-approval | detail | — | — | I | `verification/[id]/page.tsx:93,107` |
| **Batch multi-citizen dispatch** | — | `requestConsent` only | `POST /api/consents/batch-request` | **X** | legacy `frontend/apps/web/src/app/(dashboard)/verification/page.tsx:267` |
| **`share-access` (requester reads shared claims)** | — | `accessSharedCredential` | `POST /api/consents/share-access` | **D** | `lib/data/types.ts:188`; **0 call sites** |
| Share-token QR (`/api/shares/*`) | — | — | create/redeem/status | **X** | `backend/src/routes/share.routes.ts:9-11` |

### 3.4 Verification

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| Comprehensive verify from consent | `/portal/verification/[id]` | `verifyCredential` | `POST /api/verification/verify-credential` | I | `verification/[id]/page.tsx:195`, `live-client.ts:302` |
| `verifierOrgId` supplied | — | yes | required when consent given (post-fix) | I | `live-client.ts:306` |
| Four-check report rendering | detail | — | — | I | `verification/[id]/page.tsx:557+` |
| Verify by pasted credential ID | — | `VerifyInput.credentialId` | same | P | supported by type, no dedicated screen |
| Legacy `/api/credentials/verify` | — | — | still mounted | — | `credential.routes.ts:12` (deprecated path) |

### 3.5 Organizations and trust

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| Org list + filters | `/portal/organizations`, `/portal/issuers` | `listOrganizations` | `GET /api/organizations` | I | `organizations/page.tsx:44` |
| Org detail | `/portal/issuers/[id]` | `getOrganization` | `GET /api/organizations/:id` | I | `issuers/[id]/page.tsx:27` |
| Approve / grant issuer | `/portal/organizations` | `updateOrganizationStatus` | `PATCH /api/organizations/:id/status` | I | `organizations/page.tsx:140,163` |
| **Create organization** | register step 2 | `createOrganization` | `POST /api/organizations` | **X** | `register/page.tsx:133-176` says "nothing here is submitted"; 0 call sites |
| Trust list | `/portal/trust-registry` | `listTrustRegistry` | `GET /api/trust-registry` | I | `trust-registry/page.tsx:48` |
| Trust entry detail | `/portal/issuers/[id]` | `getTrustEntry` | `GET /api/trust-registry/:orgId` | I | `issuers/[id]/page.tsx:27` |
| Register issuer | `/portal/trust-registry` | `registerTrustIssuer` | `POST /api/trust-registry/register` | I | `trust-registry/page.tsx:78` |
| Suspend/revoke trust | same | `updateTrustStatus` | `PATCH /api/trust-registry/:id/status` | I | `trust-registry/page.tsx:98` |

### 3.6 Audit, profile, health

| Feature | UI | DataClient | Backend | Status | Evidence |
|---|---|---|---|---|---|
| Audit list + filters | `/portal/audit` | `listAuditLogs` | `GET /api/audit-logs` | I | `audit/page.tsx:55` |
| Audit search | client-side filter | `search` param | ignored server-side | P | `live-client.ts:410-414` |
| Profile read/update | `/portal/profile` | `getProfile`, `updateProfile` | `GET/PATCH /api/profiles/me` | I | `profile/page.tsx:41-51` |
| Citizen directory | `/new` issuer + requester | `listCitizens` | `GET /api/profiles/citizens` | I | `credentials/new/page.tsx:61`, `verification/new/page.tsx:33` |
| Health check | — | `checkHealth` | `GET /api/health` | **D** | `live-client.ts:419`; **0 call sites** |
| Push token registration | — | — | `POST/DELETE /api/push-tokens` | **X** | `backend/src/routes/push.routes.ts:9-10` |

### 3.7 Persona coverage

| Persona | Portal surfaces | Gaps |
|---|---|---|
| **Super Admin** | overview, all credentials, all requests, organizations, trust registry, audit | counts capped at 50; no user directory; no platform error log |
| **Issuer** | issue, revoke, evidence desk, org detail | no batch issuance; no "issued by me" server filter beyond `issuerOrgId` |
| **Requester/Verifier** | new request, request detail, verify, issuers | **no batch multi-citizen request**; **no shared-claims viewer** (share-access unused) |
| **Citizen** | my records, sharing requests, approvals, activity | no wallet/offline; no share QR (mobile-owned) |

---

## 4. Missing or broken functionality (with references)

### 4.1 Dashboard and list counts are silently truncated — **broken**

V2 requests up to 100 rows; the backend caps `limit` at 50 for credentials, consents, and trust registry (audit caps at 100). Every dashboard statistic is then computed from the returned page.

| Claim | Evidence |
|---|---|
| V2 asks for 100 | `app/(portal)/portal/page.tsx:189-191,341-344`; `credentials/new/page.tsx:62`; `issuers/page.tsx:27-28`; `organizations/page.tsx:44-46`; `trust-registry/page.tsx:48-49`; `verification/new/page.tsx:32` |
| Backend caps at 50 | `backend/src/validators/credential.validator.ts:45`, `consent.validator.ts:73`, `trust.validator.ts:28` |
| Counts use page length | `portal/page.tsx:50-52` (`items.length`), `:190-192`, `:343-345` |

**Impact:** an admin with 53 credentials sees "50". The earlier integration doc recorded `pagination.total = 53` from the live API, which confirms the server knows the true count.

### 4.2 No session renewal — **missing**

`POST /api/auth/refresh` exists at `backend/src/routes/auth.routes.ts:12`; V2 has no caller. `lib/server/session.ts` defines `SESSION_COOKIE` and a max-age derived from `expires_at`, so the cookie simply dies. The mobile app does this correctly (`frontend/apps/mobile/src/api.ts:31-51`) and is the reference implementation.

### 4.3 Institution onboarding stops at step 1 — **missing**

`app/register/page.tsx:64` calls `register` only. Lines 133–176 render a Step 2 panel whose copy states the organization call is not submitted. `createOrganization` (`lib/data/types.ts:193`) has no caller. The backend endpoint is `POST /api/organizations` (`organization.routes.ts:12`), open to any authenticated user.

### 4.4 Batch consent request lost — **missing (legacy parity)**

Legacy sends `batchRequestConsent` from `frontend/apps/web/src/app/(dashboard)/verification/page.tsx:267`. V2 has no batch UI and no `requestConsent` loop. Backend support remains at `consent.routes.ts:10`.

### 4.5 Shared-claims viewer unused — **dead code**

`accessSharedCredential` is declared (`lib/data/types.ts:188`), implemented in both clients (`live-client.ts:291`, `mock-client.ts:735`), and never called by any page. The requester-side "read exactly what was shared" path is therefore unreachable in V2.

### 4.6 Health and share/push surfaces absent — **missing**

- `checkHealth` has no UI (`live-client.ts:419`).
- `/api/shares/*` (`share.routes.ts:9-11`) has no V2 client method or UI.
- `/api/push-tokens` (`push.routes.ts:9-10`) is mobile-only by design; noted for completeness, not a V2 defect.

### 4.7 Deployment now fails closed without `BACKEND_URL` — **regression risk**

`lib/server/backend.ts` was rewritten by the mobile PR to throw when `BACKEND_URL` is absent, with no default. `.env.example` now ships `BACKEND_URL=` empty. Any environment that previously relied on the hardcoded Railway fallback will fail every proxy call with a 500. This is the correct security posture but a deployment-breaking change that must be verified in Vercel settings.

### 4.8 Security posture inherited from main — **blocked on `security/p0-fixes`**

At HEAD, `demo.routes.ts:11` is public and service-role backed; `profile.controller.ts:83` calls `listCitizens()` with no caller; `consent.service.ts` falls back to all claims; `trust.service.ts:444` returns claims without a consent. The `security/p0-fixes` branch (`5bd0f91`) corrects all four but is based on `b4e10cc` and is not merged. **No V2 feature in this report may depend on pre-fix disclosure behaviour.**

---

## 5. API contract inconsistencies across web, mobile and backend

| # | Contract | Web V2 | Mobile | Backend | Consequence |
|---|---|---|---|---|---|
| C1 | Refresh | absent | `refreshSession` | `POST /api/auth/refresh` | V2 sessions die early |
| C2 | List caps | requests 100 | requests 50 | caps 50 / 100 | both clients can undercount |
| C3 | Consent credential payload | reads `claims` only when approved | reads `claims` for `values` map | returns full claims (main) / header only (p0-fixes) | mobile must tolerate header-only |
| C4 | Verification claims | renders `allowedClaims` | not used | all claims without consent (main) / none (p0-fixes) | V2 must not assume claims without consent |
| C5 | Batch request | absent | absent | present | capability unused by both clients |
| C6 | Share tokens | absent | absent | present | capability unused by both clients |
| C7 | `search` | client-side | absent | ignored | results depend on current page |
| C8 | Org domain vocabulary | `network_admin` | — | `admin` | already normalised (`normalize.ts:95`) |
| C9 | Consent status `CONSUMED` | absent | absent | not in CHECK constraint | consumption is recorded as `EXPIRED` |
| C10 | Register response | normalises snake_case | same | raw profile row | consistent, fragile |

---

## 6. Required changes

### 6.1 Frontend changes (V2 only, behind existing seams)

| # | Change | Files | Depends on |
|---|---|---|---|
| F1 | Silent session refresh: store refresh token in an HttpOnly `cl_refresh` cookie, add `POST /api/auth/refresh` route handler, refresh-on-401 in the proxy once, then retry | `lib/server/session.ts`, `app/api/auth/login/route.ts`, `app/api/auth/refresh/route.ts` (new), `app/api/proxy/[...path]/route.ts` | B1 |
| F2 | True counts: read `pagination.total` for stat tiles and add "showing X of Y" where a page is capped | `app/(portal)/portal/page.tsx`, list headers | none |
| F3 | Institution step 2: call `createOrganization` after registration while authenticated, surface PENDING state | `app/register/page.tsx`, `lib/data/live-client.ts` | none |
| F4 | Batch request composer: reuse `verification/new` claim picker, multi-email input, call batch endpoint through `requestConsent` extension | `app/(portal)/portal/verification/new/page.tsx`, `lib/data/types.ts`, `lib/data/live-client.ts` | B2 |
| F5 | Shared-claims viewer for requesters: call `accessSharedCredential` from the approved request detail | `app/(portal)/portal/verification/[id]/page.tsx`, `lib/data/*` | B3 |
| F6 | Health indicator in the portal shell footer/account area | `components/portal/portal-shell.tsx` | none |
| F7 | Consent-claims guard: when the backend returns a header-only credential, render requested keys with "Not shared" instead of blank | `app/(portal)/portal/verification/[id]/page.tsx` | B4 |
| F8 | Surface `CONSUMED` status if migration 003 lands | `lib/types.ts`, `lib/data/normalize.ts`, detail timeline | B5 |

### 6.2 Backend changes (only where the frontend cannot be correct alone)

| # | Change | Reason |
|---|---|---|
| B1 | Keep `POST /api/auth/refresh` (already present); ensure it accepts a refresh token without a live access token | F1 |
| B2 | Return per-recipient results from `batch-request` (already does) and accept an optional `credentialId` | F4 |
| B3 | None — `share-access` already returns approved claims only after `p0-fixes` | F5 |
| B4 | **Merge `security/p0-fixes`** so consent reads are header-only | F7 |
| B5 | Migration for `CONSUMED` + `consumed_at` (optional; deferred) | F8 |
| B6 | Optional: server-side `search` and raised read caps for authenticated admins | F2 |

Backend work is deliberately minimal. The only hard prerequisite is B4.

---

## 7. Phased implementation plan

### Phase 1 — Session continuity (F1, B1)
**Acceptance:** an expired access token triggers exactly one refresh; a successful refresh retries the original request invisibly; a rejected refresh clears both cookies and lands on `/login` with the existing expiry message. Concurrent 401s cause one refresh, not many.

### Phase 2 — Truthful numbers (F2, B6 optional)
**Acceptance:** with more than 50 credentials, the admin tile equals `pagination.total`; no stat is derived from a truncated page; a "showing 50 of N" note appears where pagination is capped.

### Phase 3 — Institution onboarding (F3)
**Acceptance:** an institution registration creates the account and then the organization, the result screen shows PENDING from the server, and an admin sees the pending org in `/portal/organizations`.

### Phase 4 — Requester completeness (F4, F5, B2, B3)
**Acceptance:** a requester can dispatch to multiple citizens in one action and see per-recipient outcomes; for an approved request, the requester sees exactly the approved claims and nothing else. Requires `p0-fixes` merged (B4) for F5 to be provably safe.

### Phase 5 — Contract hardening (F7, F8, B4, B5)
**Acceptance:** V2 renders correctly against both header-only and full-claim consent payloads; no screen shows a claim the citizen did not approve; `CONSUMED` renders as its own state.

### Phase 6 — Polish (F6)
**Acceptance:** health status visible and accurate; no dead DataClient methods remain (`accessSharedCredential`, `checkHealth` all reachable).

**Dependency order:** Phase 1 is independent. Phases 2 and 3 are independent of each other. Phase 4's F5 depends on B4. Phase 5 depends on B4. Phase 6 is cosmetic.

---

## 8. End-to-end testing plan

### 8.1 Persona matrix

| Persona | Positive path | Negative path |
|---|---|---|
| Super Admin | approve org, grant issuer types, register trust, suspend trust, read all audit | non-admin cannot call `PATCH /api/organizations/:id/status` |
| Issuer | issue approved type, revoke with reason, read own records | issue unapproved type → 403; issue for another org → 403 |
| Requester | create single + batch request, verify approved consent, read shared claims | open a pending request → no claim values; verify with wrong `verifierOrgId` → 400/403 |
| Citizen | approve subset, withdraw, see history | respond to another citizen's request → 403; read unapproved claim → absent |

### 8.2 Web ↔ mobile interoperability

| Scenario | Expected |
|---|---|
| Requester creates request in V2 → citizen opens Requests tab in mobile | request appears without push (60 s poll) or immediately with push |
| Requester shows request QR in V2 → citizen scans in mobile | identical request; citizen approves subset |
| Citizen approves in mobile → V2 requester reloads detail | status APPROVED, approved claim count matches |
| Requester runs verification in V2 | consent becomes non-reusable; mobile shows "no longer usable" |
| Citizen withdraws in mobile → V2 verification attempt | rejected with consent reason |
| Session expiry on both clients | mobile silent refresh; V2 silent refresh after F1 |

### 8.3 Contract regressions to assert

1. Consent payload is header-only after B4 (no `claims`, no `issuer_signature`).
2. `share-access` with an empty approved set returns 403, never all claims.
3. Verification without `consentId` returns `allowedClaims: {}`.
4. `listCitizens` as a citizen returns only self; as an issuer returns active citizens without phone.
5. `/api/demo/dashboard` returns only `demo-` identifiers.

### 8.4 Design preservation checks
Trustline tokens unchanged (`app/globals.css`, `tailwind.config.ts`), no new visual language introduced, reduced-motion honoured, responsive breakpoints unchanged at 375/768/1440.

---

## 9. Risks and open questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | `p0-fixes` rebase conflicts in `credential.service.ts` and `trust.service.ts` (mobile PR touched both) | rebase onto `66ce5b3` first, re-run typecheck, then start Phase 4/5 |
| R2 | `BACKEND_URL` now mandatory; unset env breaks all V2 traffic | verify Vercel env before deploying any Phase 1 change |
| R3 | Refresh cookie design (HttpOnly vs rotation) affects CSRF surface | design in Phase 1, review before merge |
| R4 | Batch request may exceed request size or hit per-recipient rate limits | cap recipients, return partial results |
| R5 | Mobile expects `consent.credential.claims`; header-only payload degrades its claim labels | coordinate mobile fallback in the same release as B4 |

---

## 10. What was verified vs not

**Verified in source:** every row of the matrix, all file references, the mobile PR delta, the presence/absence of call sites, the limit caps, the refresh endpoint, the four blocking security defects on `main`.

**Not verified (requires runtime):** live proxy behaviour, actual Supabase row counts, whether V2's deployed `BACKEND_URL` is set, and the true effect of the 50-row cap on production data.

---

*Prepared read-only. No implementation started. Awaiting approval before any change to code, configuration, database, or deployment.*
