import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["ADMIN", "ENGINEER"], default: "ENGINEER" },
    active: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 0, select: false },
    referenceVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);
export const User = mongoose.model("User", schema);
