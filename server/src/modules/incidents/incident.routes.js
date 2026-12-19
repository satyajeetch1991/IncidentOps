import { Router } from "express";
import { id } from "../../utils/http.js";
import * as controller from "./incident.controller.js";
export const incidents = Router();
incidents.param("id", (req, res, next, value) => {
  id.parse(value);
  next();
});
incidents.route("/").get(controller.list).post(controller.create);
incidents.route("/:id").get(controller.detail).patch(controller.edit);
incidents.patch("/:id/assign", controller.assign);
incidents.patch("/:id/status", controller.status);
incidents.get("/:id/activity", controller.activity);
incidents
  .route("/:id/comments")
  .get(controller.comments)
  .post(controller.comment);
