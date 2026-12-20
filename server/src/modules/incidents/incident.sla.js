import {
  severities,
  statuses,
  activeStatuses,
} from "../../constants/domain.js";
import { fail } from "../../utils/http.js";

const hours = { P1: 2, P2: 8, P3: 24, P4: 72 };
function millis(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime()))
    fail(400, "INVALID_INPUT", "Expected a valid timestamp");
  return date.getTime();
}
export function calculateDeadline(input) {
  const { severity, cycleStartedAt } = input || {};
  if (!severities.includes(severity))
    fail(400, "INVALID_INPUT", "Unknown incident severity");
  const deadline = new Date(millis(cycleStartedAt) + hours[severity] * 3600000);
  millis(deadline);
  return deadline;
}
// Missing historical data has no measurable outcome.
export function evaluateSla(incident, now = new Date()) {
  const { status, slaDeadline, resolvedAt } = incident || {};
  if (!statuses.includes(status))
    fail(400, "INVALID_INPUT", "Unknown incident status");
  const active = activeStatuses.includes(status);
  if (slaDeadline == null || (!active && resolvedAt == null))
    return { remainingMs: null, breached: null, compliant: null };
  const remainingMs = millis(slaDeadline) - millis(active ? now : resolvedAt);
  return {
    remainingMs,
    breached: remainingMs < 0,
    compliant: active ? null : remainingMs >= 0,
  };
}
