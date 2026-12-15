# QuoteFlow architecture

Status: implementation and local verification in progress. See `IMPLEMENTATION_STATUS.md` and `TEST_REPORT.md` for executed results. Existence of source files is not evidence that hosted Auth, RLS, Storage or deployment has been verified.

## One application, explicit trust boundaries

QuoteFlow is one Next.js App Router application using strict TypeScript and React. Domain modules contain exact money rules, input allowlists, English Canadian/Spanish copy and time-zone helpers. Components call same-origin BFF route handlers. The browser does not instantiate an authenticated Supabase Auth or Realtime client and never receives the privileged Supabase key.

The request path is:

```text
Browser → Next.js proxy / BFF → Supabase Auth + user-context Data API / Storage
                                      ↓
                         RLS + narrow transactional SQL commands
```

Ordinary queries use a new Supabase client per request in the authenticated user's context. A separate server-only privileged client is limited by code to shared abuse counters, demo cleanup, documented operational provisioning, the narrow public receipt RPC, and a validated attachment byte write. Public request receipt resolves a published, validated business slug; it accepts no arbitrary organization identifier from a form. The upload target is first allocated and authorized by the normal user-context command, then only decoded/re-encoded bytes are written to that exact target using the internal client. This prevents direct user Storage writes from bypassing file processing. These bounded code paths use a privileged provider key; they are not a claim that the provider credential itself has per-operation scopes.

Every business record has an `organization_id`. Related records use organization-aware composite foreign keys. Authorization comes from active database memberships and assignments, not editable user metadata, route identifiers or hidden controls. All exposed application tables have RLS. Application users have read grants scoped by policies and no unrestricted direct mutation grants. Mutations enter reviewed RPC transactions that validate role, scope, concurrency and state before writing totals, authors and audit events.

## Sessions, callbacks and refresh

Supabase's supported server client stores token-only sessions and PKCE state in host cookies with HttpOnly, SameSite=Lax and Secure on HTTPS. Refresh executes in the request proxy or BFF handlers, where cookies may be written. Callback destinations are an exact internal allowlist (`/app/today`, `/recovery/update`); arbitrary redirect URLs are ignored. Logout requests provider-wide sign-out before clearing application/session cookies. The UI discards in-memory state and informs other tabs through a session channel. Real-provider behavior still requires verification.

Server `getUser()` checks with the Auth service. JWT signature validation or `getClaims()` alone does not establish immediate revocation. Sensitive database commands additionally require the JWT's real TOTP authentication evidence (`amr`) to be recent and an existing `auth.sessions` row. A refreshed token's `iat` is never used as proof of reauthentication. Revoking a membership is evaluated from the current database row on subsequent accesses. Previously downloaded files remain outside application control.

The architecture does not claim a zero token-revocation window. Provider expiry, refresh reuse behavior, multi-tab refresh, callback PKCE, sign-out and stale-cookie/browser-history behavior require end-to-end tests against the configured Auth provider. Those tests remain pending until an isolated Supabase environment is available; unit tests are not substitutes.

## Commands, immutable versions and exact money

The BFF accepts strict, typed field allowlists. Tenant, actor, definitive totals and privileged states are not accepted from browser command input. SQL locks and expected row versions prevent silent concurrent overwrite. Saving an edited sent proposal creates a new numbered draft; the original remains in history. Approval validates current version and local-date expiry transactionally. Uniqueness constraints prevent duplicate approval and job records. A manual deposit records money received outside the application and never charges a card.

Amounts are integer CAD cents. Quantities use at most three decimal places; percentages use integer basis points. Browser calculations use BigInt and PostgreSQL uses exact numeric arithmetic. See `MONEY.md` for the application order and reproducible CAD 368.40 example. Tax settings are copied into each proposal version. Example taxes are fictional and require verification.

Instant timestamps are UTC; operational dates use the organization's IANA zone. Node/ICU, PostgreSQL and browser time-zone data must agree. British Columbia's 2026 permanent daylight-time policy is covered by a dedicated regression and documented in `MONEY.md`.

## Storage, PDFs and caching

Attachments belong to an authorized opportunity and private bucket. The server verifies current access for upload/download and returns bytes with `private, no-store`; the browser is never redirected to Storage or given a signed URL. Accepted image formats are JPEG/PNG/WebP, one image per request, at most 3 MB, with magic-byte validation, pixel limits and server-side re-encoding that strips unnecessary metadata. User PDF uploads remain disabled without a quarantine scanner. Generated proposal PDFs use persisted application data and no remote URL renderer.

The service worker is restricted to an explicit public-static allowlist and a useful offline page. It must never cache private HTML, RSC payloads, APIs, responses containing Set-Cookie, exported documents or customer photos. Private routes and JSON/PDF/file responses use no-store. Offline UI must block server confirmations and never claim a draft is saved before a successful server response.

## Demo and preview

The authenticated demo runs the same application code with an explicitly separate fictional-data project. Anonymous Supabase identity owns one workspace with a two-hour expiry. Server/database checks enforce expiry without depending on cleanup timing. Reset and cleanup must be owner-scoped and idempotent. Demo email/SMS, real charges, personal uploads and external webhooks are disabled. SQL demo enablement is separate from the application's environment flag so setting a browser parameter cannot activate it.

The demo perspective control selects only fixed fictional actors: owner, independent owner reviewer, coordinator, estimator and customer. The BFF authenticates the original owner before reserving a bounded actor-provisioning lease, then uses Supabase to issue a distinct anonymous identity and a controlled SQL binding to that workspace. Each actor has a separate HttpOnly cookie namespace; ordinary operations continue under that actor's normal user-context RLS permissions. The independent reviewer is a different identity from the quote author. Production ignores the demo actor selector, and has no corresponding identity-switching flow. Losing a provisioned actor's cookies produces a conflict requiring a demo reset, rather than quietly creating an unbounded replacement or adopting an arbitrary identity.

The real-provider browser suite contains a fully interactive desktop/mobile request → quote → distinct-customer approval → owner manual-deposit scenario and a two-tab logout/cookie scenario. These remain explicitly skipped without the dedicated Supabase environment. Their presence does not mean provider identity provisioning, refresh or RLS behavior passed an end-to-end test.

The visual preview is separately labelled **read-only** and uses source fixtures. It is not a persistence fallback, does not pretend Auth/RLS worked and must not intercept a failed live data request. Without Supabase configuration, real demo creation and mutation fail with setup-required responses.

## Official implementation references

Reviewed October 28, 2026: [Next.js data security](https://nextjs.org/docs/app/guides/data-security), [Supabase SSR advanced guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [production checklist](https://supabase.com/docs/guides/deployment/going-into-prod), [PWA installation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable). These references guide implementation and are not proof of a security audit.
