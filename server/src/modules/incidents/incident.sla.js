import { fail } from "../../utils/http.js";
// Code0 contract: calculateDeadline({severity, cycleStartedAt}) -> valid Date.
/** @param {{severity: string, cycleStartedAt: Date}} _cycle @returns {Date} */
export function calculateDeadline(_cycle) {
  fail(503, "SLA_PENDING", "SLA calculation is awaiting the Code0 engine.");
}
