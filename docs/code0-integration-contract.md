# Code0 integration contract

## Lifecycle

The named export `validateTransition({ incident, actor, target, engineerActive, reason, resolutionSummary, now })` lives in `server/src/modules/incidents/incident.lifecycle.js`. It is synchronous, pure, returns undefined on success and throws ApiError on failure.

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

The synchronous export `calculateDeadline({ severity, cycleStartedAt }) => Date` lives in `server/src/modules/incidents/incident.sla.js`. Input severity is P1, P2, P3 or P4. cycleStartedAt is a valid Date. Return a fresh valid Date at the end of the internal demonstration window (2, 8, 24 or 72 elapsed hours respectively). Reject invalid dates and severity with 400 INVALID_INPUT. Do not read the system clock, mutate inputs or apply local business hours.

Creation starts a cycle. Severity changes recalculate from the same cycle start. Resolution freezes remaining time at resolvedAt. Closing preserves resolution. Reopening starts a fresh cycle and clears prior resolution fields after their earlier values have been recorded in history. Completed incidents must reopen before severity changes. Meeting the deadline exactly counts as compliant.

## Runtime integration

Both modules are synchronous named ES exports. The caller supplies one object as shown in each signature. Pass `new ApiError(status,code,message)` through Express or use the throwing `fail(status,code,message)` helper. Errors serialize as `{"error":{"code":"...","message":"..."}}`.

The service validates against the persisted incident and authenticated actor within its version-checked transaction. On success it saves the state, timestamps and actor-attributed event together. Creation and priority edits call calculateDeadline using the stored cycle start. Reopening records the prior cycle's dates and SLA result and starts a fresh cycle. Severity-change history similarly captures the old target before recalculation. Acknowledgement and investigation times are represented by activity timestamps.

`evaluateSla({status,slaDeadline,resolvedAt}, now = new Date())` returns `{remainingMs, breached, compliant}`. Remaining time is deadline minus the reference instant. The reference is now for active work or resolvedAt for completed work. Active compliance is null. Missing historical samples yield three nulls. Known invalid dates produce INVALID_INPUT. Detail responses include this result and server-computed availableTargets. The UI refreshes open detail views every 30 seconds. Aggregate metrics cover the latest completed cycle of currently completed incidents.

Legacy null-deadline records remain pending until a separately reviewed backfill or a qualifying priority change/new cycle. No production backfill ran as part of development.

## Verification

Dedicated Vitest files are under server/tests/unit. The API suite checks assignment, concurrent transitions, failed-change rollback, exact event order, old cycle snapshots, filtering and aggregate metrics. The separate browser test drives two roles through closing and reopening. Independent review is pending.
