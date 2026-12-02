# ADR-0002: Check the user's current status and role on every authenticated request

## Status
**Accepted** — by Test Reviewer, 2026-12-02 (recorded as the accepting Architect-role reviewer at the Product Owner's instruction).

*History: Proposed 2026-12-02, drafted with `rbac-api-security.plan.md`'s v1.1 amendment; acceptance was required before the task implementing `rbac-api-security.AC14` could start (constitution.md / sdd-methodology.md #13, #22).*

## Context
ADR-0001 chose stateless JWT bearer tokens. Its Consequences say it "does not solve token revocation before natural expiry": a token stays valid for its full lifetime (900 seconds by default, per `rbac-api-security.plan.md`) whatever happens to the user in the meantime.

BRD-007's 2026-12-02 amendment now requires that access stops on a user's next request when they are deactivated or their role changes. `rbac-api-security.AC14` (v1.1, Approved) turns that into a contract: a valid, unexpired token is refused with 401 when its user no longer exists, is inactive, or holds a different role from the one in the token.

This can't be met by token verification alone. The server must consult current user data. The check applies to every protected route (16 route files call `authenticateRequest` today), so reversing it later would cost well over a day of rework. That meets the #13 significance bar for an ADR, not just a line in a plan.

## Decision
Keep JWT bearer tokens exactly as ADR-0001 decided (same issuance, header, lifetime and 401/403 contract). **Add one step after a token is verified:**
- Look up the token's `userId` in the existing `Users` collection (MongoDB, read by `_id`, which is already indexed), reading only `role` and `active`.
- Refuse with 401 `UNAUTHENTICATED` if the user is not found, is inactive, or their current `role` differs from the token's `role`.
- Otherwise, proceed with the role from the database, which by then equals the token's role.

`authenticateRequest` becomes asynchronous, and every caller awaits it.

**Alternatives considered:**
- **Token denylist in MongoDB:** write the token to a denylist on deactivation or role change. Rejected because it needs a new collection, plus writes from user-management code paths, to achieve the same result. The status lookup reads data that already exists.
- **Shorter token lifetime only:** for example, 60 seconds. Rejected because it narrows the gap but never closes it, so `AC14` would still fail within the window.
- **Token version counter on the user:** compare the token's version with the user's version. It works, but needs a new user field and a schema change owned by `user-management-console`, for no benefit over comparing `active` and `role` directly.

## Consequences
- **No new datastore.** The lookup reads the existing MongoDB `Users` collection, consistent with constitution.md's "MongoDB is the sole approved datastore".
- **Revocation is now partly addressed.** Deactivation and role change take effect on the next request. General revocation (forced logout of an active user, or a compromised token) is still not designed, and ADR-0001's statement on that stands.
- **One extra indexed read per authenticated request.** constitution.md sets no latency target, so none is claimed or invented here. If a target is set later, caching this lookup would be a separate decision.
- **Stateless only for the token.** The authentication step itself is no longer stateless: it depends on the database being reachable. A database outage now also blocks authenticated requests. That was effectively true already, since every protected route reads the database anyway.
- **`authenticateRequest` changes signature from synchronous to asynchronous.** TypeScript strict mode flags every caller that doesn't await the result, so none can be missed silently.
- **Refresh flow:** still not defined, as in ADR-0001.
- **Relationship to ADR-0001:** does not supersede it. It amends one of ADR-0001's Consequences ("Stateless — no server-side session store is needed"). That remains true for sessions, but not for authentication as a whole.
