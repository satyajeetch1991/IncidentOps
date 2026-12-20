# Phase 2 verification report

Final local verification on 20 December 2026 on Windows used Node 22.13.1, npm 10.9.2, an installed MongoDB 8.0.0 executable and Google Chrome. Each test suite created its own disposable replica set. The tests supplied their own connection strings, signing secrets and accounts.

| Verification | Command | Status | Observed result |
| --- | --- | --- | --- |
| Workspace dependency resolution | `npm install --prefer-online --engine-strict --strict-peer-deps --no-audit --fetch-retries=1` | PASSED | Resolved the upgraded server and browser packages. |
| Clean lockfile install | `npm ci --prefer-offline --engine-strict --strict-peer-deps --no-audit --fetch-retries=1` | PASSED | Installed 589 packages in a new temporary workspace containing the final three manifests and lockfile. MONGOMS_DISABLE_POSTINSTALL=1 skipped the optional MongoDB download. |
| Workspace package graph | `npm ls --depth=0 --workspaces` | PASSED | Both workspace manifests resolved, including Mongoose 9.13.6 and Zod 4.6.7. |
| Backend and frontend lint | `npm run lint` | PASSED | ESLint completed successfully for the workspace. |
| Lifecycle unit tests | `npm test` | PASSED | 27 cases cover state edges, authorization, active ownership and required text. |
| SLA unit tests | `npm test` | PASSED | 19 cases cover severity, deterministic arithmetic, UTC boundaries, missing samples and equality. |
| API and persistence integration | `npm test` | PASSED | 18 tests exercise Express, Mongoose, authorization, validation, references, indexes, reporting, concurrent writes, rollback and audit history. |
| Server startup, database and health | `npm test` | PASSED | One of the 18 integration tests launches server.js in a separate process, waits for startup, and checks HTTP 200 and the health JSON payload. |
| Full backend suite | `npm test` | PASSED | 64 passed across three files in 44.82 seconds. Zero failed or skipped. |
| Frontend production build | `npm run build` | PASSED | Vite produced the client/dist bundle. Rollup reported two annotation warnings in Zod dependency comments. |
| Browser-to-database workflow | `npm run test:browser` | PASSED | One end-to-end test passed. The runner reported 283.75 seconds overall and zero failed, skipped or cancelled. The test verified both roles, dashboard statistics, workload, mobile search, logout and refresh. |
| Production dependency advisories | `npm audit --omit=dev --json` | PASSED | The final production dependency graph returned zero known advisories at verification time. |
| Hosted deployments and hosted CI | — | NOT EXECUTED | Local verification only. GitHub Actions is configured to run the suites on push or pull request. |

## Reproduce the local test setup

From the root of IncidentOps, use the paths for the MongoDB executable and browser on your machine. These were the PowerShell settings for this run.

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe'
$env:MONGOMS_VERSION = '8.0.0'
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run lint
npm test
npm run build
npm run test:browser
```

Without a system MongoDB binary, mongodb-memory-server downloads one on first use. Without a Chrome channel override, install the Playwright browser with `npx playwright install chromium`. Refer to the README for operational environment variables, admin seeding and deployment instructions.

## Defects, recovery and scope

- The retired engines returned 503 or left new deadlines null. The tests now exercise actual transitions and calculated deadlines. Rejected transitions retain the previous record version and event count.
- A concurrent acknowledgement test requires exactly one success and one conflict. The reopening test checks the old breached deadline and resolution timestamp in the audit record and a fresh P1 deadline in the new cycle.
- The initial production audit reported three affected packages. After the dependency upgrades the production audit returned zero. The system-binary test fixture still manages a separate disposable database.
- During verification, a concurrent run hit the MongoDB test launcher's ten-second startup limit and a browser navigation timeout. The fixture now allows more time for startup. Subsequent runs completed with all functional assertions enabled.
- Local coverage instrumentation was not configured. Test totals describe executed cases, not a percentage of lines covered. Previous null-deadline incidents were not backfilled. Independent developer review, screenshots and actual Code0-specific assessment evidence remain pending.

See the [five-activity log](ai-development-log.md), [security review](security-review.md) and [manual acceptance checklist](manual-verification.md).
