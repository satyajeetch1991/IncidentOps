import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Router } from "express";
import { z } from "zod";
import { User } from "../users/user.model.js";
import { email, name, password, endpoint, fail } from "../../utils/http.js";
export const profile = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  active: u.active,
});
import { authenticate } from "../../middleware/authenticate.js";
export function authRoutes(secret, limiter) {
  const router = Router();
  const session = (u) => ({
    user: profile(u),
    token: jwt.sign({ ver: u.sessionVersion }, secret, {
      subject: String(u._id),
      issuer: "incidentops",
      audience: "incidentops-client",
      expiresIn: "1h",
      algorithm: "HS256",
    }),
  });
  router.post(
    "/register",
    limiter,
    endpoint(async (req) => {
      const input = z
        .object({ name, email, password })
        .strict()
        .parse(req.body);
      const u = await User.create({
        name: input.name,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, 12),
      });
      return session(u);
    }, 201),
  );
  router.post(
    "/login",
    limiter,
    endpoint(async (req) => {
      const input = z
        .object({ email, password: z.string().min(1).max(200) })
        .strict()
        .parse(req.body);
      const u = await User.findOne({ email: input.email }).select(
        "+passwordHash +sessionVersion",
      );
      if (!u?.active || Buffer.byteLength(input.password) > 72 || !(await bcrypt.compare(input.password, u.passwordHash)))
        fail(401, "INVALID_LOGIN", "Invalid email or password");
      return session(u);
    }),
  );
  router.use(authenticate(secret));
  router.get(
    "/me",
    endpoint((req) => profile(req.user)),
  );
  router.post(
    "/logout",
    endpoint(async (req) => {
      await User.updateOne(
        { _id: req.user._id },
        { $inc: { sessionVersion: 1 } },
      );
      return { signedOut: true };
    }),
  );
  return router;
}
