import mongoose from "mongoose";
import { readEnv } from "./config/env.js";
import { createApp } from "./app.js";
const env = readEnv();
try {
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  createApp(env).listen(env.PORT, () =>
    console.log("IncidentOps API listening on port", env.PORT),
  );
} catch {
  console.error(
    "Database startup failed. Check MongoDB connectivity and credentials.",
  );
  process.exitCode = 1;
  await mongoose.disconnect();
}
