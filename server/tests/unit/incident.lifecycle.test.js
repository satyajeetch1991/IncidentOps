import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import {
  validateTransition,
  availableTargets,
} from "../../src/modules/incidents/incident.lifecycle.js";
const owner = new mongoose.Types.ObjectId();
const admin = { id: "administrator", role: "ADMIN" };
const engineer = { id: String(owner), role: "ENGINEER" };
function request(status, target, actor = admin) {
  return {
    incident: { status, assignedEngineer: owner },
    actor,
    target,
    engineerActive: true,
    reason: "Symptoms recurred",
    resolutionSummary: "Capacity restored",
    now: new Date("2025-01-01T00:00:00Z"),
  };
}
describe("lifecycle", () => {
  it.each([
    ["OPEN", "ACKNOWLEDGED", admin],
    ["ACKNOWLEDGED", "INVESTIGATING", engineer],
    ["ACKNOWLEDGED", "INVESTIGATING", admin],
    ["INVESTIGATING", "RESOLVED", engineer],
    ["INVESTIGATING", "RESOLVED", admin],
    ["RESOLVED", "CLOSED", admin],
    ["RESOLVED", "INVESTIGATING", admin],
    ["CLOSED", "INVESTIGATING", admin],
  ])("allows %s to %s for %o", (from, to, actor) => {
    const input = request(from, to, actor);
    expect(validateTransition(input)).toBeUndefined();
    expect(availableTargets(input.incident, actor, true)).toContain(to);
    expect(input.incident.status).toBe(from);
  });
  it.each([
    ["OPEN", "RESOLVED"],
    ["OPEN", "OPEN"],
    ["CLOSED", "ACKNOWLEDGED"],
    ["RESOLVED", "OPEN"],
  ])("rejects %s to %s", (from, to) => {
    expect(() => validateTransition(request(from, to))).toThrowError(
      expect.objectContaining({ status: 409, code: "INVALID_TRANSITION" }),
    );
  });
  it.each([
    ["OPEN", "ACKNOWLEDGED"],
    ["RESOLVED", "CLOSED"],
    ["RESOLVED", "INVESTIGATING"],
    ["CLOSED", "INVESTIGATING"],
  ])("restricts %s to %s to admins", (from, to) => {
    expect(() => validateTransition(request(from, to, engineer))).toThrowError(
      expect.objectContaining({ status: 403 }),
    );
  });
  it.each([
    ["ACKNOWLEDGED", "INVESTIGATING"],
    ["INVESTIGATING", "RESOLVED"],
  ])("checks trusted ownership for %s", (from, to) => {
    expect(() =>
      validateTransition(
        request(from, to, { ...engineer, id: "someone-else" }),
      ),
    ).toThrowError(expect.objectContaining({ status: 403 }));
  });
  it.each([
    ["OPEN", "ACKNOWLEDGED"],
    ["CLOSED", "INVESTIGATING"],
  ])("requires an active owner for %s to %s", (from, to) => {
    const input = request(from, to);
    for (const invalid of [
      { ...input, engineerActive: false },
      { ...input, incident: { status: from } },
    ]) {
      expect(() => validateTransition(invalid)).toThrowError(
        expect.objectContaining({ status: 409, code: "INACTIVE_REFERENCE" }),
      );
    }
  });
  it.each([undefined, "", "  "])(
    "rejects missing or blank resolution and reopening text (%s)",
    (value) => {
      for (const input of [
        { ...request("INVESTIGATING", "RESOLVED"), resolutionSummary: value },
        { ...request("CLOSED", "INVESTIGATING"), reason: value },
      ]) {
        expect(() => validateTransition(input)).toThrowError(
          expect.objectContaining({ status: 400 }),
        );
      }
    },
  );
  it.each([null, {}, request("BROKEN", "OPEN"), request("OPEN", "UNKNOWN")])(
    "rejects malformed input",
    (input) => {
      expect(() => validateTransition(input)).toThrowError(
        expect.objectContaining({ status: 400 }),
      );
    },
  );
});
