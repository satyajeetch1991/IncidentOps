import "dotenv/config";
import { z } from "zod";
export function readEnv() {
  return z
    .object({
      MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
      JWT_SECRET: z.string().min(32),
      CLIENT_ORIGIN: z
        .string()
        .url()
        .refine(
          (v) => new URL(v).origin === v,
          "Use the exact origin without a trailing slash",
        ),
      PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    })
    .parse(process.env);
}
