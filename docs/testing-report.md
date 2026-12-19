# Verification report

Local execution on Windows, 19 December 2026, with Node 22.13.1 and npm 10.9.2.

| Check                                                    | Observed outcome                                                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| npm install --dry-run --engine-strict --strict-peer-deps | Dependency resolution succeeded before installation                                                                   |
| npm run lint                                             | ESLint exited 0                                                                                                       |
| npm test                                                 | Vitest 3.2.7, 1 integration file, 13 tests passed, 0 failed                                                           |
| npm run build                                            | Vite 6.4.6 generated the production client in client/dist                                                             |
| Local Chrome smoke check                                 | The sign-in page rendered its labeled controls. The authenticated service catalog rendered its empty-directory state. |

The final 13-test run took 23.20 seconds. Supertest used the real Express app and Mongoose models. mongodb-memory-server generated an isolated MongoDB 7.0.24 replica set with a fixture-owned URI. A preliminary 10-test run also passed using the installed MongoDB 8.0.0 binary. Tests did not connect to a configured development or production database.

## Coverage

Registration and duplicate email, rejection of public role input, incorrect credentials, authentication, role and resource restrictions, empty analytics, services, invalid and concurrent incident creation, unique IDs, inactive service and engineer validation, assignment, account deactivation with active work, comments, activity ordering, pending-engine rollback, search, pagination, SLA filtering, aggregates, concurrent edit conflicts, and logout revocation.

The analytics test inserts a completed-state fixture directly into its disposable database to exercise metrics while the real lifecycle endpoint is gated. No fixture values appear in the application. The API tests execute as an ordered incident scenario.

## Remaining verification

The standalone lifecycle and SLA rule suites belong to Code0. Full browser journey, mobile and keyboard acceptance checks are listed in manual-verification.md. Hosted CI, Vercel, Render and Atlas deployment were not exercised.
