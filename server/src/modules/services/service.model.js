import mongoose from "mongoose";
export const Service = mongoose.model(
  "Service",
  new mongoose.Schema(
    {
      name: { type: String, required: true, unique: true },
      description: { type: String, default: "" },
      active: { type: Boolean, default: true },
      referenceVersion: { type: Number, default: 0, select: false },
    },
    { timestamps: true },
  ),
);
