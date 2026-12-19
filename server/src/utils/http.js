import { z } from "zod";
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const fail = (status, code, message) => {
  throw new ApiError(status, code, message);
};
export const id = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid database ID");
export const name = z.string().trim().min(2).max(100);
export const email = z.string().trim().email().max(254).toLowerCase();
export const password = z
  .string()
  .min(12)
  .refine((v) => Buffer.byteLength(v) <= 72, "Maximum 72 UTF-8 bytes");
export const endpoint =
  (handler, status = 200) =>
  async (req, res) =>
    res.status(status).json({ data: await handler(req) });
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError)
    return res.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: err.issues
          .map((i) => i.path.join(".") + " " + i.message)
          .join(", "),
      },
    });
  if (err.code === 11000)
    return res.status(409).json({
      error: {
        code: "DUPLICATE",
        message: "A record with those details already exists.",
      },
    });
  const known = err instanceof ApiError;
  const status = known
    ? err.status
    : err.type === "entity.parse.failed"
      ? 400
      : err.type === "entity.too.large"
        ? 413
        : 500;
  res.status(status).json({
    error: {
      code: known ? err.code : "REQUEST_FAILED",
      message: known
        ? err.message
        : status === 500
          ? "Internal server error"
          : "Invalid request body",
    },
  });
}
