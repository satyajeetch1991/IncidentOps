import mongoose from "mongoose";
import { Incident, Activity, Counter, Comment } from "./incident.model.js";
import { Service } from "../services/service.model.js";
import { User } from "../users/user.model.js";
import { fail } from "../../utils/http.js";
import { calculateDeadline } from "./incident.sla.js";
import { validateTransition } from "./incident.lifecycle.js";

export async function getIncident(id, session = null) {
  const item = await Incident.findById(id).session(session);
  if (!item) fail(404, "NOT_FOUND", "Incident not found");
  return item;
}
async function lockActive(model, query, session, message) {
  const result = await model.updateOne(
    { ...query, active: true },
    { $inc: { referenceVersion: 1 } },
    { session },
  );
  if (!result.matchedCount) fail(409, "INACTIVE_REFERENCE", message);
}
const lockService = (id, s) =>
  lockActive(Service, { _id: id }, s, "Choose an active service");
const lockEngineer = (id, s) =>
  lockActive(
    User,
    { _id: id, role: "ENGINEER" },
    s,
    "Choose an active engineer",
  );
const log = (item, actor, type, details, session) =>
  Activity.create([{ incident: item._id, actor: actor._id, type, details }], {
    session,
  });
function deadline(item) {
  try {
    return calculateDeadline({
      severity: item.severity,
      cycleStartedAt: item.cycleStartedAt,
    });
  } catch (error) {
    if (error.code === "SLA_PENDING") return null;
    throw error;
  }
}
export const createIncident = (input, actor) =>
  mongoose.connection.transaction(async (session) => {
    await lockService(input.service, session);
    const seq = await Counter.findByIdAndUpdate(
      "incident",
      { $inc: { value: 1 } },
      { new: true, upsert: true, session },
    );
    const item = new Incident({
      ...input,
      reportedBy: actor._id,
      incidentId: "INC-" + String(seq.value).padStart(6, "0"),
      cycleStartedAt: new Date(),
    });
    item.slaDeadline = deadline(item);
    await item.save({ session });
    await log(item, actor, "CREATED", "Incident reported", session);
    return item;
  });
export function mutateIncident(id, input, actor, operation) {
  return mongoose.connection.transaction(async (session) => {
    const item = await getIncident(id, session);
    const isAdmin = actor.role === "ADMIN";
    if (operation === "assign" && !isAdmin)
      fail(403, "FORBIDDEN", "Administrator access required");
    if (
      operation === "edit" &&
      !isAdmin &&
      ![item.reportedBy, item.assignedEngineer].some((v) =>
        v?.equals(actor._id),
      )
    )
      fail(
        403,
        "FORBIDDEN",
        "Only the reporter, assignee or administrator may edit",
      );
    if (item.version !== input.version)
      fail(409, "STALE_VERSION", "Incident changed. Reload before editing.");
    if (operation === "assign") {
      await lockEngineer(input.assignedEngineer, session);
      const former = item.assignedEngineer;
      item.assignedEngineer = input.assignedEngineer;
      await log(
        item,
        actor,
        "ASSIGNED",
        (former || "Unassigned") + " → " + input.assignedEngineer,
        session,
      );
    } else if (operation === "edit") {
      const { version, ...changes } = input;
      if (changes.service) await lockService(changes.service, session);
      if (changes.severity && changes.severity !== item.severity) {
        if (["RESOLVED", "CLOSED"].includes(item.status))
          fail(409, "COMPLETED", "Reopen before changing severity");
        await log(
          item,
          actor,
          "SEVERITY_CHANGED",
          item.severity + " → " + changes.severity,
          session,
        );
        item.severity = changes.severity;
        item.slaDeadline = deadline(item);
      }
      Object.assign(item, changes);
      await log(
        item,
        actor,
        "EDITED",
        Object.keys(changes).join(", "),
        session,
      );
    } else {
      const now = new Date();
      const engineerActive = Boolean(
        item.assignedEngineer &&
        (await User.exists({
          _id: item.assignedEngineer,
          active: true,
          role: "ENGINEER",
        }).session(session)),
      );
      validateTransition({
        incident: item.toObject(),
        actor: { id: String(actor._id), role: actor.role },
        target: input.status,
        engineerActive,
        reason: input.reason,
        resolutionSummary: input.resolutionSummary,
        now,
      });
      const previous = item.status;
      const reopened =
        ["RESOLVED", "CLOSED"].includes(previous) &&
        input.status === "INVESTIGATING";
      if (input.status === "ACKNOWLEDGED" || reopened) {
        await lockEngineer(item.assignedEngineer, session);
      }
      item.status = input.status;
      if (reopened) {
        item.closedAt = null;
        item.resolvedAt = null;
        item.resolutionSummary = "";
        item.rootCause = "";
        item.cycleStartedAt = now;
        item.slaDeadline = deadline(item);
      }
      if (item.status === "RESOLVED") {
        item.resolvedAt = now;
        item.rootCause = input.rootCause;
        item.resolutionSummary = input.resolutionSummary;
      }
      if (item.status === "CLOSED") item.closedAt = now;
      await log(
        item,
        actor,
        reopened
          ? "REOPENED"
          : item.status === "RESOLVED"
            ? "RESOLVED"
            : "STATUS_CHANGED",
        [
          previous + " → " + item.status,
          input.reason,
          input.resolutionSummary,
          input.rootCause,
        ]
          .filter(Boolean)
          .join(" · "),
        session,
      );
    }
    item.increment();
    await item.save({ session });
    return item;
  });
}
export async function listIncidents(query) {
  const { q, sla, sort, page, limit, ...filter } = query;
  if (q) {
    const escaped = Array.from(q, (c) =>
      "\\^$.*+?()[]{}|".includes(c) ? "\\" + c : c,
    ).join("");
    filter.$or = ["title", "incidentId"].map((k) => ({
      [k]: { $regex: escaped, $options: "i" },
    }));
  }
  if (sla === "pending") filter.slaDeadline = null;
  else if (sla) {
    filter.slaDeadline = { $ne: null };
    filter.$expr = {
      [sla === "overdue" ? "$gt" : "$lte"]: [
        { $ifNull: ["$resolvedAt", "$$NOW"] },
        "$slaDeadline",
      ],
    };
  }
  const order =
    sort === "severity"
      ? { severity: 1, _id: -1 }
      : {
          createdAt: sort === "oldest" ? 1 : -1,
          _id: sort === "oldest" ? 1 : -1,
        };
  const [items, total] = await Promise.all([
    Incident.find(filter)
      .sort(order)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("service assignedEngineer", "name"),
    Incident.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}
export async function history(id, model) {
  await getIncident(id);
  return model
    .find({ incident: id })
    .sort({ createdAt: 1, _id: 1 })
    .populate("actor", "name");
}
export async function addComment(id, body, actor) {
  await getIncident(id);
  return Comment.create({ incident: id, actor: actor._id, body });
}
