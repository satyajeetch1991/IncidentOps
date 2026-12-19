import { fail } from "../../utils/http.js";
// Code0 contract: validateTransition({incident, actor, target, engineerActive, reason, resolutionSummary, now}) -> void or ApiError.
/** @param {{incident: object, actor: {id: string, role: string}, target: string, engineerActive: boolean, reason?: string, resolutionSummary?: string, now: Date}} _request @returns {void} */
export function validateTransition(_request) {
  fail(
    503,
    "LIFECYCLE_PENDING",
    "Status changes are unavailable until the lifecycle engine is installed.",
  );
}
