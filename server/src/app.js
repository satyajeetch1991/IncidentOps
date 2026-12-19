import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "./middleware/authenticate.js";
import { authRoutes } from "./modules/auth/auth.js";
import { services } from "./modules/services/service.routes.js";
import { users } from "./modules/users/user.routes.js";
import { incidents } from "./modules/incidents/incident.routes.js";
import { analytics } from "./modules/analytics/analytics.routes.js";
import { errorHandler } from "./utils/http.js";
export function createApp(config) {
  const app = express();
  app.disable("x-powered-by");
  if (process.env.RENDER === "true") app.set("trust proxy", 1);
  app.use(
    helmet(),
    cors({ origin: config.CLIENT_ORIGIN }),
    express.json({ limit: "32kb" }),
  );
  if (process.env.NODE_ENV !== "test")
    app.use(morgan(":method :status :response-time ms"));
  const limited = (limit) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMIT",
          message: "Too many requests. Try again later.",
        },
      },
    });
  const api = express.Router();
  api.get("/health", (req, res) => res.json({ data: { status: "ok" } }));
  api.use(limited(1200));
  api.use("/auth", authRoutes(config.JWT_SECRET, limited(30)));
  api.use(authenticate(config.JWT_SECRET));
  api.use("/incidents", incidents);
  api.use("/services", services);
  api.use("/users", users);
  api.use("/analytics", analytics);
  app.use("/api/v1", api);
  app.use((req, res) =>
    res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "Route not found" } }),
  );
  app.use(errorHandler);
  return app;
}
