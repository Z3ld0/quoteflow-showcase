# Operational runbook

Use a dedicated Supabase project and Vercel environment for each of development/test, fictional demo and real service. The demo must never point to real customer data. Existing unrelated projects are outside this task's scope.

## Provisioning and onboarding

1. Install the pinned Node/package-manager versions and run `pnpm install --frozen-lockfile`.
2. For local Supabase, install/start Docker and run `pnpm db:start`; inspect the CLI output locally for endpoints and keys without copying secrets into reports. Run `pnpm db:reset` only for the disposable local project. Docker is not currently installed in the execution environment.
3. For hosted test/demo, create or select an explicitly designated new project after checking any nonzero cost. Apply tracked migrations and generate types using that project's schema. Never apply migration/reset scripts to an unrelated connected project.
4. Copy `.env.example` into an ignored local env file. Set `APP_URL`, `APP_ENV`, server-only Supabase URL/publishable/secret keys, a cryptographically random `RATE_LIMIT_SALT` and `CRON_SECRET`. Configure distinct values in Vercel by environment; do not place a secret in `NEXT_PUBLIC_*`, Git, CI logs or browser storage.
5. Configure HTTPS, exact Auth callback/recovery allowlists and provider email confirmation templates. Configure SMTP for real service, verify actual delivery and use a separate invitation flow. Demo external email remains disabled.
6. Create the private Storage bucket and apply its recorded policies. Keep user PDF uploads disabled until an actual quarantine scanner and release process exist.
7. Provision a real organization's initial owner only through a reviewed operator procedure against the intended project and identity. Do not expose role selection during signup. Set business name, IANA zone, services, tax examples replaced with verified settings, retention, discount threshold and security/privacy contacts.
8. Enroll the owner in provider TOTP, challenge successfully, then issue single-use time-limited invitations to the intended recipients. Test owner `aal1` denial through direct RPC before onboarding real data.
9. Enable anonymous sign-in and demo SQL/runtime flags only in the dedicated fictional environment. Run the seed/reseed script only with its explicit demo environment guard. Production must keep those flags off.
10. Run all checks and record the report. Connect the private repository and isolated preview only after its applicable gates pass. Configure a POST-capable internal scheduler for cleanup; the endpoint is not an unauthenticated or GET cron.

The server-only privileged key is used for shared abuse counters, janitor/provisioning, the published-slug public request RPC and writing processed image bytes to a user-authorized allocated path. It is not used for ordinary workspace reads or business edits. Review these callers whenever changing the internal client; never replace user-context reads wholesale with the privileged client to fix an RLS error.

For the first real-service organization, create/confirm the designated provider account through the provider's supported flow, sign in and enroll/verify TOTP at `/mfa`. Set the ignored operator variables `SERVICE_DATABASE_URL`, `ORGANIZATION_OWNER_USER_ID`, `ORGANIZATION_NAME`, `ORGANIZATION_SLUG` and `PROVISION_CONFIRM=create-designated-service-organization`, with `APP_ENV=service` (or production) and `DEMO_ENABLED=false`. Run `pnpm organization:provision`. The script verifies the provider account and database identity, rejects a demo project, inserts organization/membership/audit in a transaction and leaves public requests unpublished. Without its explicit variables it exits with code 2 and changes nothing. This guard was executed locally; successful real-service onboarding remains untested without the provider.

Scripts for reseed and onboarding read `.env.local` through Node's supported env-file option; ordinary app requests never read operator database credentials. Prefer injecting operator variables only for the command, then remove them from local configuration. Never copy those values into reports.

## Demo expiry, reset and cleanup

Each visitor's authenticated anonymous identity owns one workspace, expiring after two hours. The database checks expiry during access even if cleanup is late. Reset must target only that identity's demo workspace. Cleanup runs idempotently through `/api/cron/cleanup` with a bearer `CRON_SECRET`; it must never delete real-service organizations. Do not put the cron secret in a URL or screenshot. Review rate-counter and abandoned-upload retention in the operational schedule.

Do not call an environment demo-enabled solely because the UI says demo. Verify both app configuration and the database's internal demo policy. Do not introduce a production role-switch route. Fictional actor perspectives must use distinct authenticated identities with their own normal RLS permissions.

The demo perspective selector provisions at most one identity per fixed actor slot through a short database lease and an owner-session check. A lost actor cookie intentionally returns a recoverable conflict: reset that visitor's demo to recover; do not reuse real administrator credentials or create an unrestricted actor-replacement endpoint. Reset/cleanup must remove or enqueue all associated provider identities. Validate this lifecycle with the real provider, including an interrupted provisioning lease and repeated cleanup.

To execute provider browser scenarios after provisioning the isolated environment, set `QF_E2E_PROVIDER_ENABLED=1` for `pnpm test:e2e`. The tests use real browser forms and the actual BFF; they do not intercept provider requests. They create fictional visitor workspaces, test two widths and separate identities, download the real proposal PDF, record a manual deposit, check cookie flags and exercise two-tab logout. Without that explicit environment gate they are reported skipped. They do not establish a forced token-expiry refresh test or a physical iPhone/Android installation test.

## Identity recovery and access removal

- Password recovery uses a fresh provider recovery link and the exact callback allowlist. Responses avoid identifying whether an account exists. Never store or email a replacement password.
- TOTP removal requires a fresh successful challenge. Do not invent recovery codes that Supabase has not issued. If the authenticator is lost, a documented operator identity-verification process is required; follow the provider's current supported administrative procedure, audit the operator action and re-enroll MFA. This manual process must be defined by the real service owner before launch.
- Remove business access by setting the controlled membership inactive through an authorized command. Preserve an old JWT and cookie in a test account and verify BFF/Data API/RPC/Storage denial afterward. A business access removal does not erase downloaded files.
- Logout uses provider sign-out before clearing application cookies and UI state. Test two tabs, Back navigation and the next user on a shared device. Do not claim immediate universal JWT revocation; see `SECURITY.md`.

## Backup and restoration rehearsal

Provider backup/PITR features depend on the selected plan and must be checked in the actual account. Database backups do not by themselves establish that Storage object bytes are recoverable. No active backup policy or completed rehearsal is claimed in this repository until an operator records the evidence below.

1. Select a disposable test project and create known fictional records plus private synthetic attachments. Record row counts and SHA-256 hashes of the synthetic file bytes; store no tokens in the record.
2. Use the provider-supported backup/export method for the selected plan. Export database schema/data/required role configuration according to current provider guidance. Separately preserve authorized private Storage bytes and their metadata in an encrypted, access-controlled backup destination.
3. Restore into a different empty disposable project. Do not overwrite the source or a real service. Apply/reconcile migrations and the appropriate Storage policies. Reconfigure env secrets, callbacks and Auth settings explicitly; never assume they are restored by the database dump.
4. Compare business counts, tenant links, money totals and attachment hashes. Sign in as test actors and verify own access, foreign-tenant denial, selected-version PDF totals and private file downloads.
5. Record UTC start/end, operator, plan features verified, restore target identity, commands/tool versions with secrets omitted, row/hash results, test results, failures and corrective actions. Record actual recovery duration and observed data gap only after measuring them.
6. Tear down the disposable restore target only under the account owner's approved lifecycle. Keep the rehearsal report under the configured retention policy.

**Rehearsal status:** pending; no dedicated disposable project or backup capability has been configured for QuoteFlow. Do not infer recoverability from migration files or synthetic fixtures.

## Retention, export and deletion

Organization retention is configurable. Logical archiving preserves delivered quote versions and audit history. Physical deletion requires a reviewed operator workflow covering dependent business rows, private file bytes, provider Auth identities and backup retention. Do not run demo reset/TTL cleanup against real service data. A complete legal-erasure and organization-wide export workflow needs explicit policy and validation before real onboarding; do not claim automated legal compliance.

Exports must recheck current authorization and use private no-store responses. An organization-wide export requires recent owner MFA; its challenge cannot prevent a legitimate reader from copying data already available to them. Escape spreadsheet formula prefixes when creating CSV.

## Incident response and secret rotation

Disable affected access or pause the designated deployment if needed, retain minimal redacted evidence and correlate using `X-Request-ID`. Do not log passwords, cookies, JWTs, invitation tokens, entire proposal bodies or customer uploads. Determine which project and environment are affected before changing any key.

Rotate provider keys through the provider's supported process, update the matching server-only environment variables, redeploy, verify health and the real authorization flow, then revoke old keys. Rotate `RATE_LIMIT_SALT` and `CRON_SECRET` independently and update the internal scheduler. Rotating the salt changes counter identities; account for that temporary limit reset. Review audit activity and test old credentials after revocation. Record dates and key identifiers, never plaintext values.

## Dependencies and maintenance

Pinned versions and the lockfile are required. Review upstream release notes/security advisories before upgrading, make the change on an isolated branch, run install/lint/typecheck/domain and permission tests/build/browser checks, scan the resulting lockfile and verify production CSP. Update Node/ICU and PostgreSQL/browser zone data together when operating-date tests identify a mismatch. Block publication for unresolved high/critical exploitable issues rather than suppressing scans.

Official operational references reviewed October 28, 2026: [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod), [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/advanced-guide), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). Provider configuration and tests remain separate from code controls.
