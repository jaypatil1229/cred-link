# Release acceptance

This is the follow-up to the [security integration baseline](SECURITY_INTEGRATION_REPORT.md). PR #10 targets main. Its original preview check covered the earlier integration commit.

## Changes

- Consent detail returns linked credential claims only to the authenticated holder. The requester and administrators viewing another person's consent receive a credential header. Approval requires an explicit selection of available, requested claims and a pending, unexpired consent.
- Single and batch requests require an approved organization. Web and mobile submit explicit selections. An all-fields request for a linked credential presents individually selectable keys. An unlinked request without explicit field names cannot be approved.
- Issuance requires the organization to own the configured signing identity and have domain accreditation. Credential verification checks trust for the recorded issuer organization. Independent QA organizations cannot issue with the configured NIT key.
- Migration 005 removes direct full-row disclosure through consent and removes direct API-client write privileges on the listed service-managed tables. The web shared-claims route remains disabled with HTTP 403 pending isolated acceptance.

## Verification and release gates

The pnpm 9.15.4 frozen-lockfile workspace install passed with lifecycle scripts disabled. The web runner passed 14 checks, including seven refresh checks. The backend passed five isolated tests, including owner, requester, unauthorized user, and explicit approval checks against a fixture PostgREST endpoint. Web, backend, and mobile typechecks passed. The Next.js production build, backend TypeScript emit, and offline Expo public configuration check and Android JavaScript bundle export passed.

Disposable PostgreSQL 18 accepted migrations 001–005 with a minimal auth schema. Reapplying 005 succeeded and the unsafe full-row consent policy was absent afterward. This exercises PostgreSQL migration behavior. Verify service-role permissions, actual grants and the authenticated RLS behavior in staging before applying 005 to shared Supabase.

The previous integration report describes earlier checks. Fresh shared Supabase QA passed registration, login, refresh-token rotation, and identity retrieval for a synthetic citizen and institution. Organization creation returned HTTP 201 and a subsequent read confirmed PENDING. The synthetic citizen dashboard returned zero credentials. Local backend startup recorded the issuer sync guard, database health returned HTTP 200 and the public demo returned HTTP 200. Administrative approval, trust onboarding, batch requests, database-backed consent, cross-platform QR, issuance, verification and revocation remain unverified. No native camera, biometric or push delivery test was performed. Cross-instance refresh remains unverified.

The tracked credentials file is removed from the release diff's resulting tree while the local file is preserved. Credentials present in prior Git history require rotation through the account owners. No history rewrite was performed.

## Branch review

- The consolidation checkpoint and the P0 cherry-pick are already in PR #10.
- The landing branch predates the active V2 implementation. Its older landing changes are superseded.
- The wallet branches contain an alternate standalone frontend and legacy QR and auth changes, including a commit that adds the credentials file. The current workspace has its own citizen portal and mobile QR stack. Bringing in the alternate application and database publication is outside this release's architecture. No remote branch was removed.

## Hosting configuration

- **Vercel:** Use `frontend/apps/web` as the root and install from the `frontend` pnpm workspace. Set the server-only `BACKEND_URL` to the Railway backend origin, with no path or credentials.
- **Railway:** Use `backend` as the root. Install its lockfile, run `npm run build`, start with `npm start`, and check `/api/health`. Set `FRONTEND_URL` to the allowed browser origin. Use comma-separated `CORS_ALLOWED_ORIGINS` for any additional approved browser origins. Native apps and the Next.js server proxy can send requests without an Origin header.
- The local issuer guard is `ISSUER_DB_SYNC=off`. Independently provision and accredit any additional issuer before it can sign. Production host settings were not changed.
- The mobile EAS project ID is empty in the repository. A real project ID and provisioned push credentials are needed for device push acceptance.

## Fresh synthetic records

Run `qamy8yn0co` created the following through the API. No existing records were overwritten or deleted.

| Record | ID |
| --- | --- |
| Citizen user and profile | `9946e768-1f5f-408b-983a-57733025c132` |
| Institution user and profile | `ce0a7251-47ac-48c6-ba74-3e6471e9eb42` |
| Pending institution | `fc3568b7-df01-4fd8-98a8-f531e948cf20` |

Organization onboarding also creates an active membership for the synthetic institution user. No production migration, hosting configuration change or manual deployment was performed.

### Follow-up role-based database regression

`backend/tests/security-boundary.sql` passed against disposable PostgreSQL 18 with Supabase-style roles, grants and an `auth.uid()` stub. The holder and issuer retained credential access, the requester could read the consent but could not read the raw credential even with approved consent, and an unrelated citizen could read neither. Direct privileged writes were denied to authenticated clients. The service role retained read and write access. The fixture records were rolled back. This does not verify the grants on deployed Supabase.
