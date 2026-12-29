# Security integration

## Scope and release status

`security-integration` contains consolidation checkpoint `704a531` and security cherry-pick `7dec5e3`. The comparison baseline is `main` at `66ce5b3`. The original `security/p0-fixes` is at `5bd0f91`. The web shared-claims viewer remains gated until endpoint-level security acceptance.

| Control | Change and evidence |
| --- | --- |
| Synthetic public demo | The route imports static fixtures and does not initialize a database dependency. A fresh unauthenticated HTTP test passed. |
| Citizen directory | Citizens and unaffiliated users receive at most their own record. Broader selection requires a network administrator or institutional role with approved organization membership. The directory omits phone values. Source inspection only. |
| Consent and credential reads | Claim projection requires explicit approval and intersects with the request. List/detail authorization excludes expired approvals and detail requires the matching credential. Consent-scoped list/detail responses suppress the signed payload and QR. Projection tests passed. Database-backed route tests remain outstanding. |
| Verification | Comprehensive claim release requires active membership in the requesting organization and checks consent status, expiry, citizen, credential and domain. Legacy verification only returns claims to holders and network administrators. Source inspection only. |
| Dashboard | Counts use caller scope and database count failures propagate to the live unavailable state. Persisted count accuracy remains unverified in this run. |
| Push and mobile | Individual and batch notification calls remain in the consent service. The push service, push routes, shared packages, migrations and mobile sources have zero diff against main. Mobile typecheck passed. Device delivery was not exercised. |

## Fresh results

| Check | Result |
| --- | --- |
| Web runner | 14/14, comprising seven unit checks and seven refresh regressions |
| Backend isolated regression suite | 4/4, comprising three claim-projection checks and one demo HTTP check |
| Local production web HTTP smoke with synthetic upstream | Five scenarios passed. Five concurrent expired-token requests shared one exchange and received rotated cookies. Missing access cookie recovery, session bootstrap, shared-access HTTP 403 and CSRF rejection passed. |
| Typechecks | Web, backend and mobile passed |
| Builds | Next.js production build and backend TypeScript emit passed |

Session refresh coalescing was tested within one server instance. Cross-instance rotation remains unverified. The tests did not access shared Supabase, send Expo pushes, issue signed credentials or mutate QA records. Current branch evidence does not establish database-backed registration, onboarding, consent transitions, cross-tenant endpoint isolation, QR interoperability or credential issuance/revocation. Use a disposable Supabase environment and a separate signing identity for those checks. See the [historical verification and QA inventory](FINAL_VERIFICATION_REPORT.md) for earlier reported activity.

Commands for recurring checks are `node --experimental-strip-types --no-warnings tests/run.ts` from the web app and `node backend/node_modules/tsx/dist/cli.mjs --test backend/tests/security-disclosure.test.ts` from the repository root.
