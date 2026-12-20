# IncidentOps

**IncidentOps — A Full-Stack IT Incident Management and Resolution Platform**

_Report. Respond. Resolve._

IncidentOps gives IT administrators and engineers a shared record of manually reported service incidents. A report connects the affected service, severity, owner, discussion and chronological change history. The dashboard reads operational metrics from MongoDB.

## What works

Engineer registration, administrator seeding, login and revocation, protected profiles, service and team management, incident reporting and editing, assignments, personal queues, comments, audit history, server-driven search/filter/sort/pagination, and database-backed analytics.

An administrator acknowledges an OPEN report after assignment. An administrator or its assigned engineer can investigate and resolve it with a summary. An administrator closes it or reopens a resolved/closed incident with an active owner and a reason. Reopening starts a new investigation cycle and preserves the previous SLA outcome in history.

Internal resolution targets are P1 2 hours, P2 8 hours, P3 24 hours and P4 72 hours. Reprioritization uses the current cycle start. Exact-deadline resolution counts as compliant. Historical reports created with a null deadline stay visible under the pending filter.

## Run locally

Use Node 22 LTS (22.13.1 or later in the 22.x line), npm and a transaction-capable MongoDB replica set. Atlas works for development. A standalone mongod does not support this application’s multi-document writes. Use an empty development database and a database user with write and index privileges.

From the repository root in PowerShell:

```powershell
npm ci
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

Set the following values in the local environment files. Generate a random secret locally, for example with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Keep it on the server.

| Variable                                | Purpose                                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| MONGODB_URI                             | Server database URI with a database name, credentials and replica-set options as applicable                 |
| JWT_SECRET                              | High-entropy signing key, minimum 32 characters                                                             |
| CLIENT_ORIGIN                           | Exact frontend origin without trailing slash, locally http://localhost:5173                                 |
| PORT                                    | Optional API port, default 4000                                                                             |
| ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD | One-time administrator seed inputs. Use a unique password of at least 12 characters, maximum 72 UTF-8 bytes |
| VITE_API_URL                            | Browser-visible API base including /api/v1, locally http://localhost:4000/api/v1                            |

```powershell
npm run seed:admin -w server
npm run dev
```

Remove the seed credentials from the environment file after seeding. The seed is idempotent for an existing admin and refuses to promote an existing engineer. Open http://localhost:5173, sign in as admin and create a service. Register a separate engineer, report an incident, then assign it from the admin session. Refreshing the browser requires a new login.

## Repository and stack

```text
client/
  src/
    components/{ui,common,layout}/   Shared controls, states and navigation
    features/{auth,incidents,dashboard,services,team}/
    context/  lib/  pages/           Session, Axios/Query and profile
    assets/  hooks/  routes/  utils/
    App.jsx  main.jsx
  vercel.json
server/
  src/
    config/  constants/  middleware/  utils/
    modules/{auth,incidents,services,users,analytics}/
    app.js  server.js
  scripts/seed-admin.js
  tests/{unit,integration}/
tests/browser/workspace.test.js
docs/
.github/workflows/ci.yml
package.json  package-lock.json
```

The client uses React 19, Vite, React Router, TanStack Query, Axios, React Hook Form, Zod, Tailwind CSS, an adapted [shadcn/ui Skeleton](https://ui.shadcn.com/r/styles/new-york/skeleton.json) and locally owned Radix/CVA controls, Lucide and Recharts. Express 5 and Mongoose implement the modular API. Users, services, incidents, comments and activity logs have separate collections. A counters collection allocates human-readable IDs. Incident writes, concurrency guards and corresponding audit entries commit together.

## Testing

```powershell
npm run lint
npm test
npm run build
```

Vitest and Supertest start an ephemeral single-node MongoDB replica set. The integration suite always obtains its URI from its own fixture and never reads MONGODB_URI. The first run needs network access for the MongoDB binary. The GitHub Actions workflow runs the same checks. Local verification passed 27 lifecycle tests, 19 SLA tests, 18 integration tests and one cross-role browser test. See [commands, results and scope](docs/testing-report.md).

### Browser verification

Run the cross-origin end-to-end check from the repository root. It starts a disposable MongoDB replica set, seeds its own administrator, and launches a Vite client plus Express API on loopback. It uses generated passwords and separate browser contexts for the administrator and engineer.

```powershell
npx playwright install chromium
npm run test:browser
```

To use an existing Chrome installation, set `$env:PLAYWRIGHT_CHANNEL = "chrome"` and skip the Chromium download. To use an installed MongoDB binary for either test suite, point `MONGOMS_SYSTEM_BINARY` at the executable. The test process still creates its own temporary database.

## Deployment

1. Create an Atlas replica-set database user scoped to the application database. Allow connections from the backend environment and configure the connection string with its database name.
2. On Render, create a Node web service from the repository root. Use Node 22.x, build command `npm ci --include=dev` and start command `npm start -w server`. Set MONGODB_URI, JWT_SECRET and CLIENT_ORIGIN. Render supplies PORT. Use /api/v1/health as the liveness path. Run the seed once from a trusted environment against the intended database.
3. On Vercel, import the same repository with root directory client and Vite preset. Enable access to workspace files outside the root for the shared lockfile. Use the default Vite build script and dist output. Set VITE_API_URL to the HTTPS Render base ending in /api/v1 before building. client/vercel.json supports deep links.
4. Set CLIENT_ORIGIN to the deployed HTTPS frontend origin and restart the backend. Verify sign-in, service creation, report creation, deep-link routing and logout. Set a separate database and origin for preview deployments.

Provider references: [Render Express deployment](https://render.com/docs/deploy-node-express-app) and [Vite static deployment](https://vite.dev/guide/static-deploy.html).

## Security and limitations

JWTs live in tab memory and expire after one hour. Logout revokes all current sessions for that user. Sensitive mutations use role and resource checks, server-side allowlists, bounded inputs, optimistic versioning and transactional reference checks. Password hashes, signing keys and database credentials stay on the server. The application assumes a single trusted organization with open engineer registration. For broader production use, add organization-scoped invitations, a shared rate-limiting store, paginated histories and a reviewed SLA backfill. Search currently uses escaped literal matches.

## Developer guide and assessment evidence

- [Architecture, database design and workflow walkthrough](docs/architecture.md)
- [REST endpoints and validation](docs/api-documentation.md)
- [Code0 integration contract](docs/code0-integration-contract.md)
- [Manual acceptance checks](docs/manual-verification.md)
- [Testing report](docs/testing-report.md)
- [Code0 development log template](docs/code0-development-log.md)

Codex assisted with the core and five follow-up activities. The developer reported that Code0 was unavailable. The original Code0-specific assessment evidence and independent developer verification remain outstanding.

- [Five Codex activities and independent review checklists](docs/ai-development-log.md)
- [Technical interview questions and answers](docs/interview-preparation.md)
- [Security findings and verification](docs/security-review.md)

Demonstration evidence to add after independent review: dashboard screenshot, incident timeline showing a reopened cycle, and the test runner output.
