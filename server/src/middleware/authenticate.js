import jwt from "jsonwebtoken";
import { User } from "../modules/users/user.model.js";
import { fail } from "../utils/http.js";
export const admin = (req, res, next) =>
  req.user.role === "ADMIN"
    ? next()
    : fail(403, "FORBIDDEN", "Administrator access required");
export const authenticate = (secret) => async (req, res, next) => {
  let claims;
  try {
    const token = req.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
    claims = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: "incidentops",
      audience: "incidentops-client",
    });
  } catch {
    fail(401, "UNAUTHORIZED", "Sign in to continue");
  }
  const user = await User.findById(claims.sub).select("+sessionVersion");
  if (!user?.active || user.sessionVersion !== claims.ver)
    fail(401, "SESSION_EXPIRED", "Session expired. Sign in again.");
  req.user = user;
  next();
};
