export const human = (s) =>
  s
    ?.toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase()) || "—";
export const date = (s) =>
  s
    ? new Date(s).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
export const severities = ["P1", "P2", "P3", "P4"];
export const levels = { P1: "Critical", P2: "High", P3: "Medium", P4: "Low" };
export const states = [
  "OPEN",
  "ACKNOWLEDGED",
  "INVESTIGATING",
  "RESOLVED",
  "CLOSED",
];
