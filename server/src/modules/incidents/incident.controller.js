import { z } from "zod";
import { endpoint } from "../../utils/http.js";
import { Activity, Comment } from "./incident.model.js";
import {
  createIncident,
  listIncidents,
  getIncident,
  mutateIncident,
  history,
  addComment,
} from "./incident.service.js";
import {
  fields,
  edits,
  assignment,
  transition,
  listQuery,
} from "./incident.schema.js";
export const create = endpoint(
  (req) => createIncident(fields.parse(req.body), req.user),
  201,
);
export const list = endpoint((req) =>
  listIncidents(listQuery.parse(req.query)),
);
export const detail = endpoint(async (req) =>
  (await getIncident(req.params.id)).populate(
    "service assignedEngineer reportedBy",
    "name active",
  ),
);
const update = (operation, schema) =>
  endpoint((req) =>
    mutateIncident(req.params.id, schema.parse(req.body), req.user, operation),
  );
export const edit = update("edit", edits);
export const assign = update("assign", assignment);
export const status = update("status", transition);
export const activity = endpoint((req) => history(req.params.id, Activity));
export const comments = endpoint((req) => history(req.params.id, Comment));
export const comment = endpoint((req) => {
  const { body } = z
    .object({ body: z.string().trim().min(1).max(3000) })
    .strict()
    .parse(req.body);
  return addComment(req.params.id, body, req.user);
}, 201);
