# Local verification

1. Start a replica set, seed the admin, and sign in. Create an active service in Services. Confirm the dashboard shows zero incidents and unavailable sample-based metrics in a fresh database.
2. Register an engineer in a second browser window. Report a P2 incident against the service. Open the details and verify its number, OPEN status, creation activity and pending SLA.
3. Assign the engineer as admin. Check My incidents and Team workload. Attempt to deactivate the engineer with active work. Expect a conflict and an active account.
4. Comment as the engineer. Edit severity and inspect the timestamped activity. Open an edit form in a second session before saving another edit. A stale submission must return a conflict.
5. Search the title and public incident ID. Combine severity, service, assignee and pending-SLA filters. Verify the dashboard and analytics against the queue.
6. Attempt an acknowledgement. Expect the pending-engine 503 and no status event or state change.
7. Deactivate the service. Verify existing details remain readable and new reports cannot select it. Check profile editing, sign-out, refresh requiring sign-in, mobile sidebar and keyboard access.

These are repeatable manual checks. Automated execution results are in testing-report.md.
