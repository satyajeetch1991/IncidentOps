import { afterAll, beforeAll, expect, it } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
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
  database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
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
  expect(incident.slaDeadline).toBeNull();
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
it("stores comments and leaves status and audit untouched on pending lifecycle actions", async () => {
  const path = "/incidents/" + incident._id;
  await call("post", path + "/comments", engineer)
    .send({ body: "Investigating upstream latency" })
    .expect(201);
  expect(
    (await call("get", path + "/comments", admin)).body.data[0].actor.name,
  ).toBe(account.name);
  await call("patch", path + "/status", admin)
    .send({ version: 1, status: "ACKNOWLEDGED" })
    .expect(503);
  expect((await call("get", path, admin)).body.data.status).toBe("OPEN");
  expect(
    (await call("get", path + "/activity", admin)).body.data.map((e) => e.type),
  ).toEqual(["CREATED", "ASSIGNED"]);
});
it("filters, bounds and paginates on the server", async () => {
  const rows = await call(
    "get",
    "/incidents?q=timeout&severity=P2&sla=pending&page=2&limit=2",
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
it("invalidates tokens on logout", async () => {
  await call("patch","/users/me",engineer).send({name:"Updated Engineer"}).expect(200);
  const own=await call("get","/users/"+ownerId,engineer).expect(200);
  expect(own.body.data.name).toBe("Updated Engineer");
  expect(own.body.data).not.toHaveProperty("sessionVersion");
  await call("post", "/auth/logout", engineer).expect(200);
  await call("get", "/auth/me", engineer).expect(401);
});

it("validates database IDs and reports missing resources consistently", async () => {
  const missing = new mongoose.Types.ObjectId().toString();
  for (const group of ["incidents", "services", "users"]) {
    const invalid = await call("get", "/"+group+"/invalid", admin).expect(400);
    expect(invalid.body.error.code).toBe("INVALID_INPUT");
    const absent = await call("get", "/"+group+"/"+missing, admin).expect(404);
    expect(absent.body.error.code).toBe("NOT_FOUND");
  }
  await call("get","/services/"+service,admin).expect(200);
});

it("returns bounded JSON parser errors, health and browser response headers", async () => {
  const health=await api.get("/api/v1/health").expect(200);
  expect(health.body.data.status).toBe("ok");
  expect(health.headers["x-content-type-options"]).toBe("nosniff");
  const preflight=await api.options("/api/v1/incidents").set("Origin","http://localhost:5173")
    .set("Access-Control-Request-Method","POST").set("Access-Control-Request-Headers","authorization,content-type").expect(204);
  expect(preflight.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  const malformed=await api.post("/api/v1/auth/login").type("json").send("{").expect(400);
  expect(malformed.body.error.code).toBe("REQUEST_FAILED");
  await api.post("/api/v1/auth/login").set("Content-Type","application/json; charset=iso-8859-1").send("{}").expect(415);
  await api.post("/api/v1/auth/login").send({email:"x".repeat(33000)}).expect(413);
});

it("persists required unique indexes, hashes and date-typed creation fields",async ()=>{
  const collections=await mongoose.connection.db.listCollections().toArray();
  expect(collections.map(c=>c.name)).toEqual(expect.arrayContaining(["users","services","incidents","comments","activitylogs","counters"]));
  for(const [collection,field] of [["users","email"],["services","name"],["incidents","incidentId"]]){
    const indexes=await mongoose.connection.db.collection(collection).indexes();
    expect(indexes.some(i=>i.unique && i.key[field]===1)).toBe(true);
  }
  const user=await User.findById(ownerId).select("+passwordHash");
  expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
  const record=await Incident.findById(incident._id);
  expect(record.createdAt).toBeInstanceOf(Date);
  expect(record.updatedAt).toBeInstanceOf(Date);
});
