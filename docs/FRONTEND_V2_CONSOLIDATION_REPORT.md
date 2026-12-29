# Frontend V2 consolidation

The consolidation checkpoint is `704a531`. The original P0 branch remains at `5bd0f91`; its cherry-pick `7dec5e3` is in `security-integration`. The local and remote main refs were at `66ce5b3` during verification. Citizen-directory scoping is present on the integration branch and absent from that main baseline.

| Area | Integration |
| --- | --- |
| Canonical web | `frontend/apps/web` contains the V2 App Router application and remains the Vercel root. The standalone V2 and the archived legacy web source remain available. |
| Backend transport | Live DataClient requests go through the same-origin Next.js proxy. Access and refresh cookies are HttpOnly, and mutation requests are subject to origin and CSRF checks. |
| Auth and onboarding | Registration, login and organization creation are source-integrated. Organization approval and subsequent role resolution require isolated runtime acceptance. |
| Dashboard | Scoped exact counts come from the backend. Live errors show an unavailable state and demo totals come from synthetic fixtures. |
| Credentials and consent | List, detail, request, batch, decision and verification paths have live integrations. Shared-claims access remains gated with HTTP 403 on the web proxy. |
| Mobile | No mobile directory changes. Existing mobile transport and shared package contracts remain in place. |

Current test counts, historical evidence, and release limitations are recorded in the [security integration report](SECURITY_INTEGRATION_REPORT.md) and [historical functional verification](FINAL_VERIFICATION_REPORT.md).
