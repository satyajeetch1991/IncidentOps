import { Skeleton } from "../ui/Skeleton";
import { useEffect, useState } from "react";
import { Inbox, AlertCircle } from "lucide-react";
import { errorText } from "../../lib/api";
import { human, levels } from "../../utils/display";
export { human, date, levels, states, severities } from "../../utils/display";
export function Badge({ value }) {
  return (
    <span className={"badge " + value}>
      <i />
      {levels[value] ? value + " " + levels[value] : human(value)}
    </span>
  );
}
export function Head({ title, subtitle, children }) {
  return (
    <header className="pagehead">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
export function Empty({ text }) {
  return (
    <div className="empty">
      <Inbox size={24} />
      <span>{text}</span>
    </div>
  );
}
export function Gate({ queries, children }) {
  const err = queries.find((q) => q.error);
  if (err)
    return (
      <div role="alert" className="notice">
        <AlertCircle size={17} />
        {errorText(err.error)}{" "}
        <button onClick={() => err.refetch()}>Retry</button>
      </div>
    );
  if (queries.some((q) => q.isPending))
    return <Skeleton role="status" aria-label="Loading" />;
  return children();
}
export function Toast() {
  const [message, set] = useState("");
  useEffect(() => {
    let timer;
    const fn = (e) => {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 5000);
    };
    window.addEventListener("notice", fn);
    return () => {
      window.removeEventListener("notice", fn);
      clearTimeout(timer);
    };
  }, []);
  return message ? (
    <div className="toast" role="status">
      {message}
      <button aria-label="Dismiss" onClick={() => set("")}>
        Ãƒ—
      </button>
    </div>
  ) : null;
}
export function Field({ label, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small role="alert">{error}</small>}
    </label>
  );
}
