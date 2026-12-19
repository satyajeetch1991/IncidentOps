import { Router } from "express";
import { Incident } from "../incidents/incident.model.js";
import { activeStatuses } from "../../constants/domain.js";
import { endpoint } from "../../utils/http.js";
export const analytics = Router();
const grouped = (key) => [
  { $group: { _id: "$" + key, count: { $sum: 1 } } },
  { $sort: { _id: 1 } },
];
analytics.get(
  "/overview",
  endpoint(async () => {
    const finished = { $in: ["$status", ["RESOLVED", "CLOSED"]] };
    const timed = {
      $and: [finished, { $ne: [{ $ifNull: ["$resolvedAt", null] }, null] }],
    };
    const eligible = {
      $and: [timed, { $ne: [{ $ifNull: ["$slaDeadline", null] }, null] }],
    };
    const count = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
    const [result] = await Incident.aggregate([
      {
        $facet: {
          status: grouped("status"),
          metrics: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                active: count({ $in: ["$status", activeStatuses] }),
                critical: count({ $eq: ["$severity", "P1"] }),
                resolved: count(finished),
                mttrHours: {
                  $avg: {
                    $cond: [
                      timed,
                      {
                        $divide: [
                          { $subtract: ["$resolvedAt", "$cycleStartedAt"] },
                          3600000,
                        ],
                      },
                      null,
                    ],
                  },
                },
                eligible: count(eligible),
                met: count({
                  $and: [eligible, { $lte: ["$resolvedAt", "$slaDeadline"] }],
                }),
              },
            },
          ],
        },
      },
    ]);
    const m = result.metrics[0] || {
      total: 0,
      active: 0,
      critical: 0,
      resolved: 0,
      mttrHours: null,
      eligible: 0,
      met: 0,
    };
    return {
      total: m.total,
      active: m.active,
      critical: m.critical,
      resolved: m.resolved,
      mttrHours: m.mttrHours,
      compliance: m.eligible ? (100 * m.met) / m.eligible : null,
      status: result.status,
    };
  }),
);
analytics.get(
  "/severity",
  endpoint(() => Incident.aggregate(grouped("severity"))),
);
analytics.get(
  "/services",
  endpoint(() =>
    Incident.aggregate([
      ...grouped("service"),
      {
        $lookup: {
          from: "services",
          localField: "_id",
          foreignField: "_id",
          as: "service",
        },
      },
      { $project: { _id: 1, count: 1, name: { $first: "$service.name" } } },
      { $sort: { count: -1, name: 1 } },
    ]),
  ),
);
analytics.get(
  "/trends",
  endpoint(async () => {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - 29);
    const rows = await Incident.aggregate([
      { $match: { createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]);
    const counts = new Map(rows.map((r) => [r._id, r.count]));
    return Array.from({ length: 30 }, (_, i) => {
      const day = new Date(start.getTime() + i * 86400000)
        .toISOString()
        .slice(0, 10);
      return { _id: day, count: counts.get(day) || 0 };
    });
  }),
);
