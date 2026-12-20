# Architecture and developer walkthrough

The Vite client calls a versioned Express API through Axios. TanStack Query owns server data and invalidates queries after successful mutations. React context owns the in-memory session. The API is a modular monolith with a single MongoDB replica set as its transaction boundary.

## Follow an incident report

1. The protected route in client/src/routes/WorkspaceRoutes.jsx renders features/incidents/IncidentForm.jsx. React Hook Form and Zod validate inputs for immediate feedback.
2. server/src/app.js installs headers, CORS, size and rate limits, then authenticates the caller. incident.routes.js dispatches to incident.controller.js, which validates the body independently using incident.schema.js.
3. incident.service.js writes to the active service as a transaction guard. A concurrent service deactivation therefore serializes against creation. A counters document allocates an INC number using an atomic increment.
4. The transaction inserts the incident and its creation activity together. A failure rolls back the number allocation and both inserts. New incidents receive a severity-based deadline before insertion. Legacy pending deadlines are null.
5. The client opens the persisted incident and queries its comments and chronological activity. Comments are single inserts, separately attributed to the authenticated actor.

## Follow reassignment and status changes

Clients send the last seen integer version. The service checks it inside a transaction before changing the incident. The active engineer record is write-locked by incrementing an internal reference version. Account deactivation writes the same document and checks active work in its transaction. Conflicts retry against a fresh snapshot. Concurrent updates based on an older incident version receive 409. Reload and review changes before submitting again.

Only admins assign engineers. Admins, reporters and assignees may edit incident content. All active users share one organization's incident queue. Assignees and admins have access to status controls, with the server validator enforcing transition rules. The details endpoint uses the same rules to supply available actions to the client. Users have no incident deletion or activity mutation endpoint.

## Persistence

| Collection   | Responsibility                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| users        | Unique normalized email, bcrypt hash excluded from selection, role, active flag and revocation version                             |
| services     | Unique name, description and active flag                                                                                           |
| incidents    | Unique public incident number, service/reporter/assignee references, category, severity, status, SLA and cycle timestamps, version |
| activitylogs | Server-authored incident changes and their actor, in chronological order                                                           |
| comments     | Attributed, timestamped incident discussion                                                                                        |
| counters     | One transactional public incident ID sequence                                                                                      |

Indexes on status/time, engineer/status, service/severity and incident/event time support queue and history reads. Literal substring searches can scan records. The queue caps page size. Full timelines and directories currently load in one request.

## Analytics definitions

Total counts all reports. Active includes OPEN, ACKNOWLEDGED and INVESTIGATING. Critical counts P1 in every state. Resolved and closed counts both completed states. MTTR is mean elapsed hours from latest cycle start to resolution among currently completed records with resolution timestamps. SLA compliance is 100 × on-time completed records / completed records with a deadline and resolution timestamp. Missing samples display a dash. Creation trends count reports per UTC calendar day over the last 30 days including today. Severity, status and service distributions count all reports. Engineer workload counts assigned active incidents.

## Security and operations

The client sends a one-hour signed bearer JWT from memory. Refreshing or closing the tab requires signing in again. Tokens stay out of cookies, local storage and URLs, so cross-site cookie authentication and CSRF tokens are unnecessary. XSS can still issue requests from a running session. Use HTTPS for both origins. Logout increments the account session version and revokes all its tokens. Deactivation also revokes tokens. Reads recheck account state on every authenticated request.

The API verifies algorithm, issuer and audience, enforces a single allowed browser origin and hashes passwords with bcrypt cost 12. Passwords are limited to 72 UTF-8 bytes. Strict schemas reject unknown writable fields. Error responses hide internal messages. Request logs contain method, status and duration only. Rate limits use process memory and Render's configured single proxy hop. Verify proxy topology before changing deployment. Multi-instance production operation requires a shared limiter store.

Transaction reference: [Mongoose transactions](https://mongoosejs.com/docs/transactions.html). Deployment security reference: [Express production security](https://expressjs.com/en/advanced/best-practice-security.html).
