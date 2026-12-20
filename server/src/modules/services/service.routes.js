import { Router } from "express";
import { z } from "zod";
import { Service } from "./service.model.js";
import { admin } from "../../middleware/authenticate.js";
import { id, name, endpoint, fail } from "../../utils/http.js";
const fields = z
  .object({ name, description: z.string().trim().max(500).optional() })
  .strict();
export const services = Router();
services.get(
  "/",
  endpoint(() => Service.find().sort({ name: 1 })),
);
services.post(
  "/",
  admin,
  endpoint((req) => Service.create(fields.parse(req.body)), 201),
);
services.get(
  "/:id",
  endpoint(
    async (req) =>
      (await Service.findById(id.parse(req.params.id))) ||
      fail(404, "NOT_FOUND", "Service not found"),
  ),
);
services.patch(
  "/:id",
  admin,
  endpoint(async (req) => {
    const changes = fields
      .partial()
      .extend({ active: z.boolean().optional() })
      .strict()
      .refine((v) => Object.keys(v).length)
      .parse(req.body);
    return (
      (await Service.findByIdAndUpdate(
        id.parse(req.params.id),
        { $set: changes },
        { returnDocument: "after", runValidators: true },
      )) || fail(404, "NOT_FOUND", "Service not found")
    );
  }),
);
