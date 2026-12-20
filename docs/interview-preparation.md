# IncidentOps interview preparation

1. **Where does a report go after submission?** React Hook Form validates local input, Axios sends a POST, the controller parses a strict Zod schema, and the service commits the incident and creation event to MongoDB.
2. **Why a modular monolith?** Users, services, incidents and analytics share deployment and transaction boundaries. Separate Express modules keep responsibilities visible without requiring cross-service consistency.
3. **Which identity is trusted for a write?** The authentication middleware verifies the bearer token, loads the current active user and checks sessionVersion. The controller passes that server-side principal to the service.
4. **How does logout revoke a JWT?** It increments sessionVersion in MongoDB. Later requests with the older version receive 401. This revokes other sessions for that account too.
5. **What does in-memory token storage cost?** Refresh requires signing in again. The token stays out of persistent browser storage. A running page still needs protection against script injection.
6. **How are public admin registrations prevented?** Registration accepts name, email and password through a strict schema. The user model defaults to ENGINEER. Administrator creation uses a separate seed script.
7. **Why do roles alone fail for investigation?** Two engineers have the same role. The validator compares the authenticated engineer ID to the stored assignedEngineer.
8. **How are skipped states prevented?** The transition table lists successors per persisted state. A valid status outside that list produces 409. Allowed edges then undergo actor, owner and required-text checks.
9. **What keeps the UI consistent with authorization?** Incident details return availableTargets from the same server rules. The mutation validates again in its transaction using current data.
10. **When can an admin reopen?** From RESOLVED or CLOSED, with a reason and an active engineer. Reopening enters INVESTIGATING and starts a new resolution window.
11. **How is a P2 deadline calculated?** Add eight elapsed hours in milliseconds to the cycle start and return a new Date. Epoch arithmetic works across midnight and daylight-saving changes.
12. **What happens at the exact target?** A zero remaining time is within target. A negative result is a breach. Resolution freezes the comparison at resolvedAt.
13. **How does reprioritization affect evidence?** The new severity uses the existing cycle start; the audit event captures the preceding deadline and measured outcome before recalculation.
14. **What does the compliance percentage measure?** Among currently resolved or closed incidents with usable deadline and resolution timestamps, it is the percentage resolved by their deadline. An empty denominator yields null.
15. **Why use a counter for display IDs?** An atomic sequence inside the creation transaction generates a readable INC number; a unique index enforces uniqueness at storage.
16. **What happens if two tabs acknowledge the same version?** One transaction commits. The competing write retries or observes a stale version and returns 409. Its event cannot commit independently.
17. **How can account deactivation race assignment?** Assignment and deactivation both write the engineer record. Deactivation also checks outstanding work in its transaction, so an active incident retains an available owner.
18. **What can a general edit change?** The strict partial schema allows report content and the expected version. Assignment and status use separate endpoints, and the server supplies the actor and timestamps.
19. **What separates the test layers?** Pure unit tests exercise rules and boundaries with fixed times. Supertest exercises HTTP and real replica-set transactions. Playwright drives separate authenticated browser contexts through a complete workflow.
20. **How would you debug a stale update?** Compare the submitted version with current details, inspect the ordered activity, refresh and review before retrying. A stale change must leave both the record and history untouched.
21. **Why preserve a null deadline on old records?** It signals missing historical data and keeps unknown results out of compliance. Retrospective deadlines require a reviewed migration policy.
22. **Which work did each tool contribute?** Codex assisted with the core, both engines, tests, review and integration. The developer reported Code0 unavailable. Developer review and original Code0-specific evidence are separate assessment items.
