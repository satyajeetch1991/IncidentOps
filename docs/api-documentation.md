# REST API

Base path `/api/v1`. JSON requests and responses. Success wraps the payload in `{"data": ...}`. Errors return `{"error":{"code":"...","message":"..."}}`. Send `Authorization: Bearer <token>` for all endpoints except health, login and registration.

| Method and path              | Input and behavior                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| GET /health                  | Process liveness                                                                   |
| POST /auth/register          | name, email, password. Creates ENGINEER, returns 201 with user and token           |
| POST /auth/login             | email, password. Returns user and token                                            |
| POST /auth/logout            | Revokes account sessions                                                           |
| GET /auth/me                 | Current profile                                                                    |
| GET /users                   | Member profiles and active incident workload                                       |
| GET /users/:id               | Member profile                                                                     |
| PATCH /users/me              | name                                                                               |
| PATCH /users/:id/status      | Admin only, boolean active for an engineer. Reassign active work first             |
| GET /services                | Catalog including inactive services                                                |
| POST /services               | Admin only, name and optional description, 201                                     |
| GET /services/:id            | Service details                                                                    |
| PATCH /services/:id          | Admin only, any of name, description, active                                       |
| POST /incidents              | title, description, service, category, severity. Returns created OPEN report, 201  |
| GET /incidents               | Filtered queue. Returns items, page, limit, total                                  |
| GET /incidents/:id           | Details with service, reporter, assignee, availableTargets and sla                         |
| PATCH /incidents/:id         | version and any creation fields. Admin, reporter or assigned engineer              |
| PATCH /incidents/:id/assign  | Admin only. version and assignedEngineer                                           |
| PATCH /incidents/:id/status  | version, status, optional reason, resolutionSummary, rootCause. See lifecycle contract |
| GET /incidents/:id/activity  | Oldest-first backend audit records with actor                                      |
| GET /incidents/:id/comments  | Oldest-first comments with author                                                  |
| POST /incidents/:id/comments | body, 1–3000 characters, returns 201                                               |
| GET /analytics/overview      | total, active, critical, resolved, mttrHours, compliance and status distribution   |
| GET /analytics/trends        | UTC days with _id and count                                                        |
| GET /analytics/severity      | Severity and count                                                                 |
| GET /analytics/services      | Service ID, name and count                                                         |

All :id path parameters and references are MongoDB ObjectId strings. Display incidentId (for example INC-000001) is searchable. Public registration requires a name of 2–100 characters, an email, and a password of at least 12 characters and at most 72 UTF-8 bytes. Incident title is 3–160 characters and description 5–5000. Categories are Availability, Performance, Data, Security and Other. Severity is P1–P4.

Queue parameters: q (literal substring of title or incident ID), status, severity, service, assignedEngineer, sla (pending/within/overdue), sort (newest/oldest/severity), page (1–100000) and limit (1–100, default 15). An exact deadline counts as within. Completed records compare resolution time to deadline. Pending records have no deadline.

Example report body:

```json
{
  "title": "Checkout requests time out",
  "description": "Checkout fails after submitting an order.",
  "service": "507f1f77bcf86cd799439011",
  "category": "Performance",
  "severity": "P2"
}
```

Validation failures return 400, expired credentials 401, forbidden writes 403, missing resources 404, stale versions or unavailable references 409, oversized bodies 413, unsupported request encodings 415, and rate limits 429. Failed status actions leave the incident and its audit trail untouched.

The incident detail payload includes `availableTargets: string[]` and `sla: {remainingMs, breached, compliant}`. Negative remainingMs indicates a breach. Active records have null compliance. Missing historical samples have null measurements. Reopening and severity-change activity may include a previousSla snapshot.
