import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { User } from "./user.model.js";
import { Incident } from "../incidents/incident.model.js";
import { activeStatuses } from "../../constants/domain.js";
import { profile } from "../auth/auth.js";
import { admin } from "../../middleware/authenticate.js";
import { id, name, endpoint, fail } from "../../utils/http.js";
export const users = Router();
users.get(
  "/",
  endpoint(async () => {
    const [people, counts] = await Promise.all([
      User.find().sort({ name: 1 }),
      Incident.aggregate([
        { $match: { status: { $in: activeStatuses } } },
        { $group: { _id: "$assignedEngineer", total: { $sum: 1 } } },
      ]),
    ]);
    const workloads = new Map(counts.map((v) => [String(v._id), v.total]));
    return people.map((u) => ({
      ...profile(u),
      workload: workloads.get(String(u._id)) || 0,
    }));
  }),
);
users.patch(
  "/me",
  endpoint(async (req) =>
    profile(
      await User.findByIdAndUpdate(
        req.user._id,
        z.object({ name }).strict().parse(req.body),
        { returnDocument: "after" },
      ),
    ),
  ),
);
users.get(
  "/:id",
  endpoint(async (req) =>
    profile(
      (await User.findById(id.parse(req.params.id))) ||
        fail(404, "NOT_FOUND", "User not found"),
    ),
  ),
);
users.patch(
  "/:id/status",
  admin,
  endpoint(async (req) => {
    const target = id.parse(req.params.id);
    const { active } = z
      .object({ active: z.boolean() })
      .strict()
      .parse(req.body);
    return mongoose.connection.transaction(async (session) => {
      const u = await User.findOneAndUpdate(
        { _id: target, role: "ENGINEER" },
        { $set: { active }, $inc: { sessionVersion: 1, referenceVersion: 1 } },
        { returnDocument: "after", session },
      );
      if (!u) fail(409, "INVALID_ACCOUNT", "Choose an engineer account");
      if (
        !active &&
        (await Incident.exists({
          assignedEngineer: target,
          status: { $in: activeStatuses },
        }).session(session))
      )
        fail(409, "ACTIVE_WORK", "Reassign active incidents first");
      return profile(u);
    });
  }),
);
