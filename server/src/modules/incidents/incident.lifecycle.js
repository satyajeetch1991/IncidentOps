import { statuses } from "../../constants/domain.js";
import { fail } from "../../utils/http.js";

const transitions = {
  OPEN: ["ACKNOWLEDGED"],
  ACKNOWLEDGED: ["INVESTIGATING"],
  INVESTIGATING: ["RESOLVED"],
  RESOLVED: ["CLOSED", "INVESTIGATING"],
  CLOSED: ["INVESTIGATING"],
};

function permitted(incident, actor, target) {
  if (actor?.role === "ADMIN" && actor.id) return true;
  return (
    actor?.role === "ENGINEER" &&
    Boolean(actor.id) &&
    Boolean(incident.assignedEngineer) &&
    String(incident.assignedEngineer) === actor.id &&
    (incident.status === "ACKNOWLEDGED" ||
      incident.status === "INVESTIGATING") &&
    transitions[incident.status].includes(target)
  );
}
function needsOwner(previous, target) {
  return (
    target === "ACKNOWLEDGED" ||
    (target === "INVESTIGATING" && ["RESOLVED", "CLOSED"].includes(previous))
  );
}
export function availableTargets(incident, actor, engineerActive) {
  if (!statuses.includes(incident?.status)) return [];
  return transitions[incident.status].filter(
    (target) =>
      permitted(incident, actor, target) &&
      (!needsOwner(incident.status, target) ||
        (incident.assignedEngineer && engineerActive === true)),
  );
}
export function validateTransition(request) {
  const { incident, actor, target, engineerActive, reason, resolutionSummary } =
    request || {};
  if (!statuses.includes(incident?.status) || !statuses.includes(target))
    fail(400, "INVALID_INPUT", "Unknown incident status");
  if (!transitions[incident.status].includes(target))
    fail(
      409,
      "INVALID_TRANSITION",
      "This transition is unavailable from the current status",
    );
  if (!permitted(incident, actor, target))
    fail(403, "FORBIDDEN", "You cannot perform this transition");
  if (
    needsOwner(incident.status, target) &&
    (!incident.assignedEngineer || engineerActive !== true)
  )
    fail(
      409,
      "INACTIVE_REFERENCE",
      "Assign an active engineer before this transition",
    );
  if (
    target === "RESOLVED" &&
    !(typeof resolutionSummary === "string" && resolutionSummary.trim())
  )
    fail(400, "INVALID_INPUT", "Provide a resolution summary");
  if (
    target === "INVESTIGATING" &&
    ["RESOLVED", "CLOSED"].includes(incident.status) &&
    !(typeof reason === "string" && reason.trim())
  )
    fail(400, "INVALID_INPUT", "Provide a reopening reason");
}
