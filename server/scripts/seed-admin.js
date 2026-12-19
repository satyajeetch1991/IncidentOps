import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { readEnv } from "../src/config/env.js";
import { User } from "../src/modules/users/user.model.js";
import { name, email, password } from "../src/utils/http.js";
const env = readEnv();
const seed = z
  .object({ ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password })
  .parse(process.env);
try {
  await mongoose.connect(env.MONGODB_URI);
  await User.init();
  const found = await User.findOne({ email: seed.ADMIN_EMAIL });
  if (found && found.role !== "ADMIN")
    throw new Error("Email already belongs to an engineer");
  if (!found)
    await User.create({
      name: seed.ADMIN_NAME,
      email: seed.ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(seed.ADMIN_PASSWORD, 12),
      role: "ADMIN",
    });
  console.log(found ? "Administrator already exists" : "Administrator created");
} catch {
  console.error(
    "Seed failed. Check database settings and choose an unused administrator email.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
