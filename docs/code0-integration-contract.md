# Code0 integration contract

## Lifecycle

Implement `validateTransition({ incident, actor, target, engineerActive, reason, resolutionSummary, now })` in `server/src/modules/incidents/incident.lifecycle.js`. It is synchronous, pure, returns undefined on success and throws ApiError on failure. The current stub throws 503 LIFECYCLE_PENDING for every request.

Incident is the stored plain Mongoose object inside the transaction, including status, assignedEngineer (ObjectId or absent), severity, version and cycle timestamps. Actor is {id: string, role: 'ADMIN' | 'ENGINEER'}. Compare normalized IDs. Target is the requested uppercase state. engineerActive describes the current assignee. now is a Date captured for this transition. Optional strings may be absent or blank.

| From               | To            | Authorized actor  | Additional input                            |
| ------------------ | ------------- | ----------------- | ------------------------------------------- |
| OPEN               | ACKNOWLEDGED  | Admin             | Active assigned engineer                    |
| ACKNOWLEDGED       | INVESTIGATING | Admin or assignee |                                             |
| INVESTIGATING      | RESOLVED      | Admin or assignee | Trimmed nonempty resolutionSummary          |
| RESOLVED           | CLOSED        | Admin             |                                             |
| RESOLVED or CLOSED | INVESTIGATING | Admin             | Trimmed nonempty reason and active engineer |

Reject other edges and repeated states with 409 INVALID_TRANSITION, forbidden actors with 403 FORBIDDEN, missing required text with 400 INVALID_INPUT, unavailable assignees with 409 INACTIVE_REFERENCE. The service performs a second write-locked engineer check on acknowledge/reopen. Never save or emit events from the engine.

## SLA

Implement synchronous `calculateDeadline({ severity, cycleStartedAt }) => Date` in `server/src/modules/incidents/incident.sla.js`. Input severity is P1, P2, P3 or P4. cycleStartedAt is a valid Date. Return a fresh valid Date at the end of the internal demonstration window (2, 8, 24 or 72 elapsed hours respectively). Reject invalid dates and severity with 400 INVALID_INPUT. Do not read the system clock, mutate inputs or apply local business hours.

Creation starts a cycle. Severity changes recalculate from the same cycle start. Resolution freezes remaining time at resolvedAt. Closing preserves resolution. Reopening starts a fresh cycle and clears prior resolution fields after their earlier values have been recorded in history. Completed incidents must reopen before severity changes. Meeting the deadline exactly counts as compliant.

## Integration and incomplete workflows

Both functions are named ES module exports. The current source signatures are `validateTransition(_request)` and `calculateDeadline(_cycle)`. Each takes one object with exactly the keys described above. Neither returns a Promise. The service supplies the current incident, authenticated actor, clock and engineerActive flag inside the transaction.

Use `new ApiError(status, code, message)` or `fail(status, code, message)` from `../../utils/http.js`. The centralized handler sends `{"error":{"code":"...","message":"..."}}` with that HTTP status. The lifecycle caller ignores the return value on success, so every rejection must throw. The SLA function returns a Date or throws.

The incident service calls validateTransition before modifying status and writing activity. An exception rolls back the entire transaction. All five lifecycle actions, resolution timestamps and reopening remain unavailable through the live API until the validator is supplied.

Creation, severity edits and reopening call calculateDeadline. Only the explicit SLA_PENDING error produces a null deadline. The pending filter exposes those records. They have no countdown, breach classification or compliance sample. Once implemented, calculate deadlines for existing pending rows from their stored severity and cycleStartedAt in a separately reviewed backfill. New writes start using the engine immediately. The API calculates compliance and filters from stored timestamps. The details view derives remaining hours from those timestamps. These targets are for the assessment.

## Tests owned by Code0

Create `server/tests/unit/incident.lifecycle.test.js` and `server/tests/unit/incident.sla.test.js`. Cover each allowed edge, illegal jumps, repeated states, unauthorized engineers, ID normalization, unassigned/inactive owners, blank reasons and summaries. Cover every severity, invalid inputs, UTC midnight and daylight-saving boundaries, date immutability and exact-deadline equality. Exercise competing status updates in integration and verify one event for the winning version. Replace pending-state integration assertions with successful transition, deadline and rollback assertions when both engines land. Record only actual extension activities in the development log.
