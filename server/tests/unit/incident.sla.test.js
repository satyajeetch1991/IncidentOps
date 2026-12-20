import { describe, it, expect } from "vitest";
import {
  calculateDeadline,
  evaluateSla,
} from "../../src/modules/incidents/incident.sla.js";
const start = new Date("2025-03-09T01:30:00-05:00");
const deadline = new Date("2025-03-09T08:30:00Z");
describe("SLA arithmetic", () => {
  it.each([
    ["P1", 2],
    ["P2", 8],
    ["P3", 24],
    ["P4", 72],
  ])("adds %s elapsed hours across a timezone change", (severity, hours) => {
    const input = new Date(start);
    const result = calculateDeadline({ severity, cycleStartedAt: input });
    expect(+result - +start).toBe(hours * 3600000);
    expect(input).toEqual(start);
    expect(result).not.toBe(input);
  });
  it.each([
    null,
    {},
    { severity: "P5", cycleStartedAt: start },
    { severity: "P1", cycleStartedAt: new Date(NaN) },
    { severity: "P1", cycleStartedAt: start.toISOString() },
    { severity: "P2", cycleStartedAt: new Date(8640000000000000) },
  ])("rejects invalid deadline input", (input) => {
    expect(() => calculateDeadline(input)).toThrowError(
      expect.objectContaining({ status: 400 }),
    );
  });
  it.each(["OPEN", "ACKNOWLEDGED", "INVESTIGATING", "RESOLVED", "CLOSED"])(
    "evaluates before, at and after deadline for %s",
    (status) => {
      for (const offset of [-1, 0, 1]) {
        const end = new Date(+deadline + offset);
        const finished = ["RESOLVED", "CLOSED"].includes(status);
        const result = evaluateSla(
          { status, slaDeadline: deadline, resolvedAt: finished ? end : null },
          finished ? new Date(+end + 99999) : end,
        );
        expect(result.remainingMs).toBe(+deadline - +end);
        expect(result.breached).toBe(offset > 0);
        expect(result.compliant).toBe(finished ? offset <= 0 : null);
      }
    },
  );
  it.each([
    { status: "RESOLVED", slaDeadline: deadline },
    { status: "OPEN", slaDeadline: null },
  ])("excludes incomplete samples", (item) => {
    expect(evaluateSla(item, start)).toEqual({
      remainingMs: null,
      breached: null,
      compliant: null,
    });
  });
  it("rejects invalid reference dates and unknown states", () => {
    for (const item of [
      null,
      {},
      { status: "CLOSED", slaDeadline: deadline, resolvedAt: new Date(NaN) },
      { status: "UNKNOWN", slaDeadline: deadline },
    ]) {
      expect(() => evaluateSla(item)).toThrowError(
        expect.objectContaining({ status: 400 }),
      );
    }
  });
  it("anchors reprioritization to the same cycle and reopening to a fresh cycle", () => {
    expect(
      calculateDeadline({ severity: "P1", cycleStartedAt: start }),
    ).toEqual(deadline);
    expect(
      +calculateDeadline({ severity: "P2", cycleStartedAt: start }) - +deadline,
    ).toBe(6 * 3600000);
    const reopened = new Date(+start + 86400000);
    expect(
      +calculateDeadline({ severity: "P1", cycleStartedAt: reopened }) -
        +deadline,
    ).toBe(86400000);
  });
});
