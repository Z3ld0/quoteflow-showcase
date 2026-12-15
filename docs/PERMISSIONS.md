# Authorization matrix

This is the intended policy represented by the migration and BFF. Verify it using real user JWTs in a disposable Supabase project before deployment. A successful UI test does not establish RLS isolation.

| Resource / action | Owner | Coordinator | Estimator | Customer | Public |
| --- | --- | --- | --- | --- | --- |
| Organization business records | Own organization | Own organization | Assigned opportunity scope | Explicit customer membership only | No |
| Opportunity read / change | Yes | Yes | Assigned only | No internal opportunity access | No |
| Customer contact read | Yes | Yes | Customers of assigned opportunities | Own customer record | No |
| Customer creation / coordination | Yes | Yes | As permitted for assigned work | No | Request form only |
| Draft proposals / editing | Yes | Yes | Assigned opportunity only | No drafts | No |
| Delivered proposal / PDF | Own organization, selected version | Own organization, selected version | Assigned scope | Current delivered version for own account | No |
| Approve / decline / request changes | Customer identity required | Customer identity required | Customer identity required | Current delivered own proposal only | No |
| Catalogue prices | Manage | Read | Read | No | Published service names only |
| Discount review | Different owner actor from requester | No | No | No | No |
| Record delivery | Authorized proposal scope | Authorized proposal scope | Assigned scope | No | No |
| Follow-ups and visits | Yes | Yes | Assigned scope | No internal schedule access | No |
| Manual payment / job conversion | Authorized role | Authorized role | No if not permitted by command | Read relevant payment status only | No |
| Internal notes, delivery bodies, audit | Owner; scope applies | Operational notes / deliveries | Assigned notes / deliveries | No | No |
| Shared ready attachments | Authorized opportunity | Authorized opportunity | Assigned opportunity | Own account, explicitly shared and ready | No |
| Membership / security settings | Recent MFA in real service | No | No | No | No |
| Organization switching | Active membership only | Active membership only | Active membership only | Active customer membership only | No |
| Reset demo | Own unexpired isolated demo | Own isolated demo only if authorized | Own isolated demo only if authorized | No arbitrary visitor reset | No |

## Checks below the UI

- Current active membership and demo expiry are checked in the database. A revoked member's previously issued JWT must not retain business-row access solely because its signature is valid.
- Estimator scope derives from assignment records joined within the same organization. IDs and client-supplied tenant filters cannot widen access.
- A customer membership is distinct from a staff membership. A UUID in `/portal/quotes/:id` is an identifier, not a capability or invitation.
- Child records, selected-version PDF exports, searches, attachments and direct Data API/RPC/Storage access require the same underlying authorization.
- Sensitive writes have no alternate direct table grant. State, author, total, role and audit fields are written by controlled transactions.
- Real-service member/security changes require owner role, `aal2`, recent TOTP `amr` evidence and an existing provider session. The isolated demo policy is explicitly different.
- Invitations check token hash, expiry, unused state and authenticated recipient address before consuming a token once and creating membership. Account registration never grants an owner role.

## Required release evidence

The integration suite must retain JWTs and cookies before revocation and retry the BFF, direct Data API, RPC and Storage afterward; attempt cross-company and cross-customer reads/writes; exercise stale proposal versions, concurrent approvals, expired/reused invitations, `aal1` sensitive operations, expired demos and cross-visitor reset. Provider Auth/Storage and browser refresh tests must run against the real isolated provider. Until those results are recorded, the matrix describes controls to verify rather than a passed audit.
