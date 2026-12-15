# Security and disclosure

QuoteFlow is a portfolio application with synthetic demonstration data. It is not certified against OWASP ASVS, SOC 2 or any law. No claim is made about Canadian data residency; database region, logs, backups, Storage and subprocessors must be checked separately for a real deployment.

Security contact: set `SECURITY_CONTACT_EMAIL` before publishing a real service. Do not submit credentials, customer documents or exploit details through public quote forms. Until a contact is configured, report privately to the repository owner; no public security inbox is represented as active.

## Threat model and controls

| Threat | Code control | Required operational evidence |
| --- | --- | --- |
| Cross-tenant/customer disclosure | Required organization keys, composite FKs, active-membership RLS, assigned estimator scope, BFF authorization | Direct Data API/RPC/Storage tests with two companies and all roles |
| Role/state/total tampering | Strict request field allowlists, no ordinary table mutation grants, trusted transactional commands | Privilege escalation and malformed command integration tests |
| Cookie-based CSRF | Exact Origin validation and JSON mutation endpoints; no state changes through GET | Browser and cross-origin negative tests |
| XSS/content injection | React escaping, plain-text validation, nonce CSP, blocked object/embed sources, nosniff | Build-based browser review and CSP violation inspection |
| Session reuse after membership removal | Database reads current membership; Auth `getUser()` in BFF; sensitive commands check provider session | Reuse old JWT/cookies after revocation; document provider token window |
| MFA bypass | Sensitive SQL checks owner role, `aal2`, recent TOTP `amr` and live session | `aal1` direct-RPC negatives and real TOTP enrollment/challenge/removal |
| Uploaded active or huge content | Allowed magic signatures, size/pixel limits, re-encoding, private authorization, no user PDFs without scanner | Real image-decoder/Storage negatives and post-revocation downloads |
| Duplicate/stale business actions | Expected versions, transaction locks, unique approval/job keys and receipt/payment idempotency | Concurrent SQL and browser retry tests |
| Abuse and resource exhaustion | Shared PostgreSQL rate buckets, bounded requests and uploads, demo quotas/TTL | Trusted ingress identity, provider limits and distributed test |
| Cache or shared-device leakage | Private no-store routes, static-only worker allowlist, logout state clearing | Two-user browser history, two tabs, PWA reopen and network cache review |
| Secret exposure | Server-only configuration and privileged client; ignored environment files; redacted error logs | CI secret/dependency scans and built-client bundle inspection |
| Demo affecting real records | Dedicated demo project, separate runtime flags, workspace owner checks, demo-only reset/cleanup | Cross-visitor reset and production-mode negative tests |

OWASP ASVS is used to select controls for validation, business logic, browser security, files, authentication, session management, authorization, data protection, logging and configuration. This is a scoped reference mapping, not an ASVS certification or claim that every requirement was verified. Supporting guidance, reviewed October 28, 2026: [ASVS](https://asvs.owasp.org/), [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), [sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

Privileged key usage is confined in code to abuse counters, the internal janitor/provisioning path, published-slug public intake, writing server-validated image bytes to a target already allocated through an authorized user transaction, and the isolated demo's bounded actor reservation/binding and queued identity cleanup. Demo provisioning first verifies the owning anonymous session, leases a fixed actor slot and obtains a separate provider identity; normal actor reads and mutations remain under RLS. Direct user Storage writes are denied. Ordinary reads, business commands and file downloads continue under the user's RLS context. This is a code boundary, not a claim that a service key has intrinsically limited provider permissions.

## Session and revocation limits

HttpOnly prevents application JavaScript from reading the session cookies. It does not prevent an XSS attacker from making requests while a session is active. SameSite is defense in depth; mutating BFF handlers independently validate Origin. Cookie Secure requires HTTPS. Exact provider redirect allowlists, confirmation mail templates and MFA policies remain deployment configuration.

Removing a business membership should deny new authorized database/file requests using old tokens. Provider logout revokes refresh/session access according to the provider's semantics; an already-issued access JWT can retain validity until expiry in paths that only verify its signature. Sensitive SQL checks the provider session as an additional control. This application does not promise instantaneous revocation of all tokens or links, and it cannot revoke a file deliberately downloaded, a screenshot or data copied from an already authorized response. Multi-tab refresh race handling and browser-state clearing require real end-to-end evidence before release.

## Release gates and current limitations

Never publish as production-ready while critical/high exploitable findings, unknown tenant-isolation failures or failed required checks remain. At initial implementation there is no configured dedicated QuoteFlow Supabase project, no Docker executable for the local Supabase stack and no completed real-provider Auth/Storage suite. No unrelated connected projects may be reused or changed to bypass that limitation. Hosting, private GitHub creation and paid resources require applicable connection/cost authorization; no paid project is assumed approved.

Backups are not represented as active. A database-and-files restore rehearsal in a disposable environment is required before real data onboarding. Dependency scans are a time-bound result; repeat on lockfile changes and follow current provider advisories. See `docs/OPERATIONS.md`, `docs/TEST_REPORT.md` and `IMPLEMENTATION_STATUS.md` for executable procedures and recorded results.

