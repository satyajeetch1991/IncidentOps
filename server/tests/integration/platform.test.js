import { afterAll, beforeAll, expect, it } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { createApp } from "../../src/app.js";
import { User } from "../../src/modules/users/user.model.js";
import { Incident } from "../../src/modules/incidents/incident.model.js";
let database, api, engineer, admin, service, incident, ownerId;
const password = randomBytes(18).toString("hex");
const account = {
  name: "Test Engineer",
  email: "engineer@example.test",
  password,
};
const call = (method, path, token) =>
  api[method]("/api/v1" + path).set("Authorization", "Bearer " + token);
beforeAll(async () => {
  database = await MongoMemoryReplSet.create({
    instanceOpts: [{ launchTimeout: 60000 }],
    replSet: { count: 1 },
  });
  await mongoose.connect(database.getUri("incidentops_test"));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  api = request(
    createApp({
      JWT_SECRET: randomBytes(32).toString("hex"),
      CLIENT_ORIGIN: "http://localhost:5173",
    }),
  );
}, 180000);
afterAll(async () => {
  await mongoose.disconnect();
  await database?.stop();
});
it("registers an engineer and withholds password hashes", async () => {
  const r = await api.post("/api/v1/auth/register").send(account).expect(201);
  engineer = r.body.data.token;
  ownerId = r.body.data.user._id;
  expect(r.body.data.user.role).toBe("ENGINEER");
  expect(r.body.data.user).not.toHaveProperty("passwordHash");
});
it("rejects duplicate email, arbitrary registration roles and invalid login", async () => {
  await api.post("/api/v1/auth/register").send(account).expect(409);
  await api
    .post("/api/v1/auth/register")
    .send({ ...account, role: "ADMIN" })
    .expect(400);
  await api
    .post("/api/v1/auth/login")
    .send({ email: account.email, password: "incorrect" })
    .expect(401);
});
it("protects reads and administrative writes", async () => {
  await api.get("/api/v1/incidents").expect(401);
  await call("post", "/services", engineer)
    .send({ name: "Payments" })
    .expect(403);
  await call("get", "/auth/me", engineer).expect(200);
});
it("returns zero counts and absent averages for an empty database", async () => {
  const r = await call("get", "/analytics/overview", engineer).expect(200);
  expect(r.body.data).toMatchObject({
    total: 0,
    active: 0,
    resolved: 0,
    critical: 0,
    mttrHours: null,
    compliance: null,
    status: [],
  });
});
it("creates and deactivates services and enforces valid incident inputs", async () => {
  const email = "admin@example.test";
  await api
    .post("/api/v1/auth/register")
    .send({ ...account, email })
    .expect(201);
  await User.updateOne({ email }, { role: "ADMIN" });
  admin = (
    await api.post("/api/v1/auth/login").send({ email, password }).expect(200)
  ).body.data.token;
  service = (
    await call("post", "/services", admin)
      .send({ name: "Payments" })
      .expect(201)
  ).body.data._id;
  await call("post", "/incidents", engineer).send({ title: "x" }).expect(400);
  await call("patch", "/services/" + service, admin)
    .send({ active: false })
    .expect(200);
  await call("post", "/incidents", engineer).send(input()).expect(409);
  await call("patch", "/services/" + service, admin)
    .send({ active: true })
    .expect(200);
});
function input() {
  return {
    title: "Payment timeout",
    description: "Checkout requests are timing out.",
    category: "Performance",
    severity: "P2",
    service,
  };
}
it("allocates unique incident numbers under concurrency and records creation", async () => {
  const rows = await Promise.all(
    [1, 2, 3].map(() =>
      call("post", "/incidents", engineer).send(input()).expect(201),
    ),
  );
  incident = rows[0].body.data;
  expect(new Set(rows.map((r) => r.body.data.incidentId)).size).toBe(3);
  expect(
    Date.parse(incident.slaDeadline) - Date.parse(incident.cycleStartedAt),
  ).toBe(8 * 3600000);
  expect(
    (await call("get", "/incidents/" + incident._id + "/activity", engineer))
      .body.data[0].type,
  ).toBe("CREATED");
});
it("validates engineer assignment, blocks deactivation and rejects stale edits", async () => {
  const path = "/incidents/" + incident._id;
  await call("patch", path + "/assign", engineer)
    .send({ assignedEngineer: ownerId, version: 0 })
    .expect(403);
  await call("patch", path + "/assign", admin)
    .send({
      assignedEngineer: String(new mongoose.Types.ObjectId()),
      version: 0,
    })
    .expect(409);
  await call("patch", path + "/assign", admin)
    .send({ assignedEngineer: ownerId, version: 0 })
    .expect(200);
  await call("patch", path, engineer)
    .send({ title: "Old edit", version: 0 })
    .expect(409);
  await call("patch", "/users/" + ownerId + "/status", admin)
    .send({ active: false })
    .expect(409);
});
it("stores comments and leaves status and audit untouched on unauthorized lifecycle actions", async () => {
  const path = "/incidents/" + incident._id;
  await call("post", path + "/comments", engineer)
    .send({ body: "Investigating upstream latency" })
    .expect(201);
  expect(
    (await call("get", path + "/comments", admin)).body.data[0].actor.name,
  ).toBe(account.name);
  await call("patch", path + "/status", engineer)
    .send({ version: 1, status: "ACKNOWLEDGED" })
    .expect(403);
  expect((await call("get", path, admin)).body.data.status).toBe("OPEN");
  expect(
    (await call("get", path + "/activity", admin)).body.data.map((e) => e.type),
  ).toEqual(["CREATED", "ASSIGNED"]);
});
it("filters, bounds and paginates on the server", async () => {
  const rows = await call(
    "get",
    "/incidents?q=timeout&severity=P2&sla=within&page=2&limit=2",
    engineer,
  ).expect(200);
  expect(rows.body.data.total).toBe(3);
  expect(rows.body.data.items).toHaveLength(1);
  await call("get", "/incidents?limit=101", admin).expect(400);
  await call("get", "/incidents?arbitrary=1", admin).expect(400);
});
it("aggregates database metrics and handles missing SLA samples", async () => {
  let r = await call("get", "/analytics/overview", admin).expect(200);
  expect(r.body.data).toMatchObject({
    total: 3,
    active: 3,
    critical: 0,
    compliance: null,
    mttrHours: null,
  });
  const start = new Date("2025-01-01T00:00Z");
  await Incident.updateOne(
    { _id: incident._id },
    {
      status: "RESOLVED",
      cycleStartedAt: start,
      resolvedAt: new Date(+start + 3600000),
      slaDeadline: new Date(+start + 7200000),
    },
  );
  r = await call("get", "/analytics/overview", admin);
  expect(r.body.data).toMatchObject({
    resolved: 1,
    mttrHours: 1,
    compliance: 100,
  });
  expect(
    (await call("get", "/analytics/trends", admin)).body.data,
  ).toHaveLength(30);
  expect(
    (await call("get", "/analytics/services", admin)).body.data[0].count,
  ).toBe(3);
  expect(
    (await call("get", "/analytics/severity", admin)).body.data[0]._id,
  ).toBe("P2");
});
it("rejects references to an inactive engineer and blocks unrelated edits", async () => {
  const user = (
    await api
      .post("/api/v1/auth/register")
      .send({ ...account, email: "other@example.test" })
      .expect(201)
  ).body.data;
  const item = await Incident.findById(incident._id);
  await call("patch", "/incidents/" + item._id, user.token)
    .send({ version: item.version, title: "Unrelated edit" })
    .expect(403);
  await call("patch", "/users/" + user.user._id + "/status", admin)
    .send({ active: false })
    .expect(200);
  await call("patch", "/incidents/" + item._id + "/assign", admin)
    .send({ version: item.version, assignedEngineer: user.user._id })
    .expect(409);
  await call("get", "/auth/me", user.token).expect(401);
});
it("commits exactly one competing edit and matching audit record", async () => {
  const item = await Incident.findOne({ status: "OPEN" });
  const path = "/incidents/" + item._id;
  const edits = await Promise.all(
    ["First edit", "Second edit"].map((title) =>
      call("patch", path, engineer).send({ version: item.version, title }),
    ),
  );
  expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
  const r = await call("get", path + "/activity", admin).expect(200);
  expect(r.body.data.filter((a) => a.type === "EDITED")).toHaveLength(1);
});
it("serializes status changes, preserves prior SLA evidence and reopens a completed cycle", async () => {
  const created = (
    await call("post", "/incidents", engineer).send(input()).expect(201)
  ).body.data;
  const path = "/incidents/" + created._id;
  const advance = (token, version, status, extra = {}) =>
    call("patch", path + "/status", token).send({ version, status, ...extra });
  const denied = await advance(admin, 0, "ACKNOWLEDGED").expect(409);
  expect(denied.body.error.code).toBe("INACTIVE_REFERENCE");
  await call("patch", path, admin)
    .send({ version: 0, status: "CLOSED" })
    .expect(400);
  await call("patch", path + "/assign", admin)
    .send({ version: 0, assignedEngineer: ownerId })
    .expect(200);
  const contenders = await Promise.all([
    advance(admin, 1, "ACKNOWLEDGED"),
    advance(admin, 1, "ACKNOWLEDGED"),
  ]);
  expect(contenders.map((r) => r.status).sort()).toEqual([200, 409]);
  await advance(engineer, 2, "INVESTIGATING").expect(200);
  await advance(engineer, 3, "RESOLVED", { resolutionSummary: " " }).expect(
    400,
  );
  // Age only the clock fields in this disposable database to exercise a breached cycle.
  const oldStart = new Date(Date.now() - 86400000);
  await Incident.updateOne(
    { _id: created._id },
    {
      cycleStartedAt: oldStart,
      slaDeadline: new Date(+oldStart + 8 * 3600000),
    },
  );
  const edit = await call("patch", path, engineer)
    .send({ version: 3, severity: "P1" })
    .expect(200);
  expect(Date.parse(edit.body.data.slaDeadline) - +oldStart).toBe(2 * 3600000);
  const resolved = await advance(engineer, 4, "RESOLVED", {
    resolutionSummary: "Restored service",
    rootCause: "Pool limit",
  }).expect(200);
  const completed = (await call("get", path, admin)).body.data;
  expect(completed.sla.compliant).toBe(false);
  const overdue = await call("get", "/incidents?sla=overdue", admin).expect(
    200,
  );
  expect(overdue.body.data.items.map((i) => i._id)).toContain(created._id);
  await advance(engineer, 5, "CLOSED").expect(403);
  await advance(admin, 5, "CLOSED").expect(200);
  await advance(engineer, 6, "INVESTIGATING", { reason: "Recurrence" }).expect(
    403,
  );
  await advance(admin, 6, "INVESTIGATING", { reason: " " }).expect(400);
  const reopened = await advance(admin, 6, "INVESTIGATING", {
    reason: "Recurrence",
  }).expect(200);
  expect(reopened.body.data).toMatchObject({
    status: "INVESTIGATING",
    resolvedAt: null,
    closedAt: null,
    version: 7,
  });
  expect(
    Date.parse(reopened.body.data.slaDeadline) -
      Date.parse(reopened.body.data.cycleStartedAt),
  ).toBe(2 * 3600000);
  const events = (await call("get", path + "/activity", admin)).body.data;
  expect(events.map((e) => e.type)).toEqual([
    "CREATED",
    "ASSIGNED",
    "STATUS_CHANGED",
    "STATUS_CHANGED",
    "SEVERITY_CHANGED",
    "EDITED",
    "RESOLVED",
    "STATUS_CHANGED",
    "REOPENED",
  ]);
  expect(events[4].previousSla.breached).toBe(true);
  expect(events.at(-1).previousSla).toMatchObject({
    breached: true,
    compliant: false,
    resolvedAt: resolved.body.data.resolvedAt,
    deadline: resolved.body.data.slaDeadline,
  });
  expect(events.at(-1).details).toContain("Recurrence");
});
it("invalidates tokens on logout", async () => {
  await call("patch", "/users/me", engineer)
    .send({ name: "Updated Engineer" })
    .expect(200);
  const own = await call("get", "/users/" + ownerId, engineer).expect(200);
  expect(own.body.data.name).toBe("Updated Engineer");
  expect(own.body.data).not.toHaveProperty("sessionVersion");
  await call("post", "/auth/logout", engineer).expect(200);
  await call("get", "/auth/me", engineer).expect(401);
});

it("validates database IDs and reports missing resources consistently", async () => {
  const missing = new mongoose.Types.ObjectId().toString();
  for (const group of ["incidents", "services", "users"]) {
    const invalid = await call("get", "/" + group + "/invalid", admin).expect(
      400,
    );
    expect(invalid.body.error.code).toBe("INVALID_INPUT");
    const absent = await call("get", "/" + group + "/" + missing, admin).expect(
      404,
    );
    expect(absent.body.error.code).toBe("NOT_FOUND");
  }
  await call("get", "/services/" + service, admin).expect(200);
});

it("returns bounded JSON parser errors, health and browser response headers", async () => {
  const health = await api.get("/api/v1/health").expect(200);
  expect(health.body.data.status).toBe("ok");
  expect(health.headers["x-content-type-options"]).toBe("nosniff");
  const preflight = await api
    .options("/api/v1/incidents")
    .set("Origin", "http://localhost:5173")
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "authorization,content-type")
    .expect(204);
  expect(preflight.headers["access-control-allow-origin"]).toBe(
    "http://localhost:5173",
  );
  const malformed = await api
    .post("/api/v1/auth/login")
    .type("json")
    .send("{")
    .expect(400);
  expect(malformed.body.error.code).toBe("REQUEST_FAILED");
  await api
    .post("/api/v1/auth/login")
    .set("Content-Type", "application/json; charset=iso-8859-1")
    .send("{}")
    .expect(415);
  await api
    .post("/api/v1/auth/login")
    .send({ email: "x".repeat(33000) })
    .expect(413);
});

it("persists required unique indexes, hashes and date-typed creation fields", async () => {
  const collections = await mongoose.connection.db.listCollections().toArray();
  expect(collections.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "users",
      "services",
      "incidents",
      "comments",
      "activitylogs",
      "counters",
    ]),
  );
  for (const [collection, field] of [
    ["users", "email"],
    ["services", "name"],
    ["incidents", "incidentId"],
  ]) {
    const indexes = await mongoose.connection.db
      .collection(collection)
      .indexes();
    expect(indexes.some((i) => i.unique && i.key[field] === 1)).toBe(true);
  }
  const user = await User.findById(ownerId).select("+passwordHash");
  expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
  const record = await Incident.findById(incident._id);
  expect(record.createdAt).toBeInstanceOf(Date);
  expect(record.updatedAt).toBeInstanceOf(Date);
});

it("starts the server entry point on an isolated replica set and serves health", async () => {
  const reservation = createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("../../src/server.js", import.meta.url))],
    {
      cwd: tmpdir(),
      windowsHide: true,
      env: {
        ...process.env,
        PORT: String(port),
        MONGODB_URI: database.getUri("incidentops_test"),
        JWT_SECRET: randomBytes(32).toString("hex"),
        CLIENT_ORIGIN: "http://localhost:5173",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const exited = once(child, "exit");
  try {
    await Promise.race([
      once(child.stdout, "data"),
      exited.then(() => {
        throw new Error("Server exited before listening");
      }),
    ]);
    const response = await fetch(
      "http://127.0.0.1:" + port + "/api/v1/health",
      { signal: AbortSignal.timeout(5000) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { status: "ok" } });
  } finally {
    if (child.exitCode === null) child.kill();
    await exited;
  }
}, 30000);
