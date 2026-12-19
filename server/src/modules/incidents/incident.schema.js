import { z } from "zod";
import { id } from "../../utils/http.js";
import { statuses, severities, categories } from "../../constants/domain.js";
export const fields = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(5000),
    service: id,
    severity: z.enum(severities),
    category: z.enum(categories),
  })
  .strict();
export const revision = z.number().int().nonnegative();
export const edits = fields
  .partial()
  .extend({ version: revision })
  .strict()
  .refine((v) => Object.keys(v).length > 1, "Supply a change");
export const assignment = z
  .object({ version: revision, assignedEngineer: id })
  .strict();
export const transition = z
  .object({
    version: revision,
    status: z.enum(statuses),
    reason: z.string().trim().max(2000).optional(),
    resolutionSummary: z.string().trim().max(5000).optional(),
    rootCause: z.string().trim().max(5000).optional(),
  })
  .strict();
export const listQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    status: z.enum(statuses).optional(),
    severity: z.enum(severities).optional(),
    service: id.optional(),
    assignedEngineer: id.optional(),
    sla: z.enum(["overdue", "within", "pending"]).optional(),
    sort: z.enum(["newest", "oldest", "severity"]).default("newest"),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(15),
  })
  .strict();
