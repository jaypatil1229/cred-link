# Historical functional verification

The earlier QA run used run identifier `qamy4l1lki`. Its report recorded an 18/21 initial tally and a separate 9/9 workflow tally with overlapping coverage. The available evidence does not establish 31 unique passes. The unrestricted citizen-directory response was a security failure in the earlier baseline. The reported five concurrent successful proxy requests were historical and are distinct from the seven automated refresh checks, which are included in the 14 web checks.

The prior audit reported a persisted credential and consent lifecycle, but its signing evidence used the configured issuer identity. That run cannot establish independent issuance for the QA organization. The current delivery run did not requery shared Supabase or alter any QA records. Browser acceptance, persisted state, and the isolated issuer workflow remain unverified for the current branch. Current results are in [Security integration report](SECURITY_INTEGRATION_REPORT.md).

## Historical inventory

The identifiers below are retained for traceability. States describe the earlier report and require fresh confirmation before any future cleanup. Preserve audit history. No cleanup was executed during this delivery.

| Type | Identifier | Final state |
|---|---|---|
| Auth user + profile | `qa-admin-qamy4l1lki@credlink.org` (`1edf7e46-053d-4d15-a03e-c73421ff7e60`) | CITIZEN (downgraded), ACTIVE |
| Auth user + profile | `qa-citizen-qamy4l1lki@credlink.org` (`6be7cb6a-ceaa-46a3-81f0-c24a5d098482`) | CITIZEN, ACTIVE |
| Auth user + profile | `qa-requester-qamy4l1lki@credlink.org` (`9ec043e1-1236-4c7b-9831-7e5c69c338bb`) | COLLEGE, ACTIVE |
| Organization | `fff889c4-647d-4ee0-9dd7-0f57d254e530` (`QAQAMY4L1LKI`) | APPROVED, isIssuer=true |
| Organization member | requester ↔ QA org | ADMIN, ACTIVE |
| Trust registry | `52c6b55d-2f46-48ed-bd4b-6638b66816e2` | VERIFIED |
| Credential | `2da28728-7e41-4b70-9f4b-06f9d50be526` | REVOKED |
| Consent | `b29904d7-fb4a-4bec-9caa-af54709d912c` | PENDING |
| Consent | `9df20f3e-32f3-4aab-bfa7-90991cfee98c` | EXPIRED (consumed) |
| Audit logs | 7 rows referencing the above | SUCCESS |
