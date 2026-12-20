import mongoose from "mongoose";
import { statuses, severities, categories } from "../../constants/domain.js";
const ref = (model, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: model,
  required,
});
const schema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    service: ref("Service", true),
    category: { type: String, enum: categories, required: true },
    severity: { type: String, enum: severities, required: true },
    status: { type: String, enum: statuses, default: "OPEN" },
    reportedBy: ref("User", true),
    assignedEngineer: ref("User"),
    slaDeadline: { type: Date, default: null },
    cycleStartedAt: { type: Date, required: true },
    resolutionSummary: String,
    rootCause: String,
    resolvedAt: Date,
    closedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true, versionKey: "version" },
);
schema.index({ status: 1, createdAt: -1 });
schema.index({ assignedEngineer: 1, status: 1 });
schema.index({ service: 1, severity: 1 });
export const Incident = mongoose.model("Incident", schema);
export const Counter = mongoose.model(
  "Counter",
  new mongoose.Schema({ _id: String, value: Number }),
);
const eventFields = {
  incident: ref("Incident", true),
  actor: ref("User", true),
};
const historySchema = (fields) => {
  const s = new mongoose.Schema(
    { ...eventFields, ...fields },
    { timestamps: true },
  );
  s.index({ incident: 1, createdAt: 1 });
  return s;
};
export const Activity = mongoose.model(
  "ActivityLog",
  historySchema({
    type: { type: String, required: true },
    details: String,
    previousSla: {
      type: new mongoose.Schema(
        {
          severity: String,
          cycleStartedAt: Date,
          deadline: Date,
          resolvedAt: Date,
          closedAt: Date,
          remainingMs: Number,
          breached: Boolean,
          compliant: Boolean,
        },
        { _id: false },
      ),
      default: undefined,
    },
  }),
);
export const Comment = mongoose.model(
  "Comment",
  historySchema({ body: { type: String, required: true } }),
);
