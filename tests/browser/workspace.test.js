import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { chromium } from "playwright";
import { createServer as createViteServer } from "vite";
import { createApp } from "../../server/src/app.js";

test(
  "two roles report, assign and review a real incident across browser, API and database",
  { timeout: 180000 },
  async (t) => {
    const replica = await MongoMemoryReplSet.create({
      instanceOpts: [{ launchTimeout: 60000 }],
      replSet: { count: 1 },
    });
    const uri = replica.getUri("browser_verification");
    let api, vite, browser;
    t.after(async () => {
      await browser?.close();
      await vite?.close();
      if (api?.listening) await new Promise((resolve) => api.close(resolve));
      await mongoose.disconnect();
      await replica.stop();
    });
    await mongoose.connect(uri);
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.init()),
    );
    api = createServer();
    api.listen(0, "127.0.0.1");
    await once(api, "listening");
    const base = "http://127.0.0.1:" + api.address().port + "/api/v1";
    vite = await createViteServer({
      root: resolve("client"),
      envDir: tmpdir(),
      logLevel: "error",
      define: { "import.meta.env.VITE_API_URL": JSON.stringify(base) },
      server: { host: "127.0.0.1", port: 0 },
    });
    await vite.listen();
    const origin = "http://127.0.0.1:" + vite.httpServer.address().port;
    const secret = randomBytes(48).toString("hex");
    const password = randomBytes(20).toString("hex");
    api.on("request", createApp({ CLIENT_ORIGIN: origin, JWT_SECRET: secret }));
    const health = await fetch(base + "/health");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).data.status, "ok");
    const seed = () =>
      promisify(execFile)(
        process.execPath,
        [resolve("server/scripts/seed-admin.js")],
        {
          cwd: tmpdir(),
          env: {
            ...process.env,
            MONGODB_URI: uri,
            CLIENT_ORIGIN: origin,
            JWT_SECRET: secret,
            ADMIN_NAME: "Workspace Admin",
            ADMIN_EMAIL: "admin@example.test",
            ADMIN_PASSWORD: password,
          },
        },
      );
    assert.match((await seed()).stdout, /Administrator created/);
    assert.match((await seed()).stdout, /already exists/);
    browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    });
    const admin = await browser.newPage(),
      engineer = await browser.newPage();
    const exceptions = [];
    for (const page of [admin, engineer]) {
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(60000);
      page.on("pageerror", (e) => exceptions.push(e.message));
      page.on("dialog", (d) => d.accept());
    }
    const link = (p, name) =>
      p.getByRole("link", { name, exact: true }).click();
    const button = (p, name) =>
      p.getByRole("button", { name, exact: true }).click();
    const heading = (p, name) =>
      p.getByRole("heading", { name, exact: true }).waitFor();
    await admin.goto(origin + "/services");
    await heading(admin, "Sign in to IncidentOps");
    await admin.getByLabel("Email address").fill("admin@example.test");
    await admin.getByLabel("Password", { exact: true }).fill(password);
    await button(admin, "Sign in");
    await heading(admin, "Operations overview");
    await link(admin, "Services");
    await button(admin, "New service");
    await admin.getByLabel("Name", { exact: true }).fill("Checkout API");
    await button(admin, "Save service");
    await heading(admin, "Checkout API");
    await engineer.goto(origin + "/register");
    await engineer.getByLabel("Full name").fill("Duty Engineer");
    await engineer.getByLabel("Email address").fill("duty@example.test");
    await engineer.getByLabel("Password", { exact: true }).fill(password);
    await button(engineer, "Create account");
    await heading(engineer, "Operations overview");
    await link(engineer, "Report incident");
    await engineer.getByLabel("Title", { exact: true }).fill("Checkout delays");
    await engineer
      .getByLabel("Description", { exact: true })
      .fill("Checkout requests are timing out.");
    await engineer
      .getByLabel("Affected service")
      .selectOption({ label: "Checkout API" });
    await engineer.getByLabel("Severity").selectOption("P1");
    await button(engineer, "Report incident");
    await heading(engineer, "Checkout delays");
    assert.equal(await engineer.getByLabel("Assign engineer").count(), 0);
    await engineer.getByLabel("Add a comment").fill("Reviewing service logs.");
    await button(engineer, "Post comment");
    await engineer
      .getByText("Reviewing service logs.", { exact: true })
      .waitFor();
    await link(admin, "All incidents");
    await admin.getByRole("link", { name: /INC-\d+.*Checkout delays/ }).click();
    await admin
      .getByLabel("Assign engineer")
      .selectOption({ label: "Duty Engineer" });
    await button(admin, "Save assignment");
    await admin.getByText("Assigned", { exact: true }).waitFor();
    async function transition(page, status, fields = {}) {
      await page.getByLabel("New status").selectOption(status);
      for (const [label, value] of Object.entries(fields))
        await page.getByLabel(label).fill(value);
      const response = page.waitForResponse(
        (r) => r.url().endsWith("/status") && r.request().method() === "PATCH",
      );
      await button(page, "Change status");
      assert.equal((await response).status(), 200);
      await page.locator(".badge." + status).waitFor();
    }
    await transition(admin, "ACKNOWLEDGED");
    await link(engineer, "My incidents");
    await engineer
      .getByRole("link", { name: /INC-\d+.*Checkout delays/ })
      .click();
    await transition(engineer, "INVESTIGATING");
    await transition(engineer, "RESOLVED", {
      "Resolution summary": "Restored checkout capacity",
      "Root cause": "Connection pool exhausted",
    });
    await link(admin, "All incidents");
    await admin.getByRole("link", { name: /INC-\d+.*Checkout delays/ }).click();
    await transition(admin, "CLOSED");
    await transition(admin, "INVESTIGATING", {
      "Reopening reason": "Timeouts returned",
    });
    await admin.getByText("Reopened", { exact: true }).waitFor();
    await link(admin, "Analytics");
    await heading(admin, "Incident analytics");
    for (const label of [
      "Total incidents",
      "Active incidents",
      "Critical incidents",
    ]) {
      const number = admin
        .locator(".stat")
        .filter({ hasText: label })
        .locator("strong");
      await number.waitFor();
      assert.equal(await number.textContent(), "1");
    }
    await admin.locator(".recharts-responsive-container svg").first().waitFor();
    await link(admin, "Team");
    await admin
      .getByRole("row")
      .filter({ hasText: "Duty Engineer" })
      .getByRole("cell", { name: "1", exact: true })
      .waitFor();
    await button(engineer, "Sign out");
    await heading(engineer, "Sign in to IncidentOps");
    await admin.setViewportSize({ width: 390, height: 844 });
    await button(admin, "Menu");
    await link(admin, "All incidents");
    await admin.getByLabel("Search incidents").fill("no match in this fixture");
    await admin
      .getByText("No incidents match this view.", { exact: true })
      .waitFor();
    await admin.getByLabel("Search incidents").fill("Checkout");
    await admin
      .getByRole("link", { name: /INC-\d+.*Checkout delays/ })
      .waitFor();
    await admin.reload();
    await heading(admin, "Sign in to IncidentOps");
    await admin.goto(origin + "/missing-page");
    await heading(admin, "Page not found");
    assert.deepEqual(exceptions, []);
  },
);
