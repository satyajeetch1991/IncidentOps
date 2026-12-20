# Security and maintainability review

Findings describe this repository and the audit response observed during local verification. Advisory severity comes from npm. Package presence alone does not establish that an incident occurred.

| ID and classification | Location and evidence | Impact | Correction and verification |
|---|---|---|---|
| DEP-01 · Critical · confirmed affected production dependency | server/package.json and package-lock.json, Mongoose database connection stack. npm audit reported the MongoDB Node driver and its Mongoose dependency chain, including the SRV validation advisory. | An affected driver can accept an inappropriate destination during SRV resolution. The documented Atlas deployment uses SRV connections. | Upgraded Mongoose to 9.13.6 and its production driver to 7.9.1. Checked the lockfile, ran the production advisory audit, and exercised transaction, indexing and CRUD behavior against a local replica set. |
| DEP-02 · High · confirmed affected production dependency | Client and server validation imports, root manifest and lockfile. npm audit identified the Zod constrained-collection advisory. | Oversized collection validation can consume excessive resources in affected versions. IncidentOps also bounds its JSON request bodies. | Updated both workspaces to Zod 4.6.7 and the client resolver to a compatible version. Removed the redundant direct root dependency. Verified request validation, form submission, production build and production audit. |
| OPS-01 · Medium · deployment-dependent risk | server/src/modules/auth/auth.js public registration and server/src/modules/incidents/incident.routes.js authenticated listing. Registration creates active engineers; the directory and incidents are shared across one organization. | A publicly reachable deployment with unrestricted registration can expose internal reports to a newly registered engineer. | Open engineer registration is an assessment requirement. Restrict a private deployment at ingress or introduce approved invitations before using it for confidential data. Check reachability and registration policy in the actual deployment. |
| OPS-02 · Low · deployment-dependent risk | server/src/app.js constructs in-memory rate limiters. The documented Render configuration trusts a single proxy hop. | Separate backend instances have separate counters. A different proxy topology changes client IP attribution. | Validate proxy hops and use a shared limiter store before multi-instance operation. Hosted infrastructure configuration was outside the local verification. |

Advisories: [MongoDB driver SRV validation](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) and [Zod collection validation](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

## Controls reviewed

- JWT verification restricts algorithm, issuer and audience. The middleware loads the current account and revocation version. Account deactivation and logout invalidate sessions. bcrypt hashes remain excluded from public profiles.
- Public registration and writes use strict schemas. Generic incident edits cannot set status, assignee, SLA timestamps, actor or version counter. The status endpoint checks the authenticated actor and the current stored assignee again when writing.
- Every successful status change and its audit event share a version-checked transaction. An illegal edge, missing summary, stale write or rejected actor rolls it back. Only active engineer and service references are accepted where required.
- Sorting and filtering use allowlists, bounded limits and literal search strings. The app logs request method, status and duration. The error handler withholds internal exceptions and distinguishes validation, conflicts and parser failures.
- The browser uses an in-memory bearer credential and exact-origin CORS. Role-aware controls improve navigation. The API remains the authorization boundary. Secrets belong only in ignored environment files.

## Maintainability findings

The retired status selector duplicated choices that the server determines. The detail response now supplies availableTargets. SLA presentation previously computed its own reference time on every render. The service now returns a measured value and the UI refreshes it. Aggregates retain database-side comparisons to support server-side filtering and cross-record metrics. Prior cycles are available in audit history; aggregate compliance is defined for the latest cycle of currently completed incidents.

Final audit and functional results are recorded in [the testing report](testing-report.md). Dependency review covered the production install graph. Independent security assessment and a live deployment review remain pending.
