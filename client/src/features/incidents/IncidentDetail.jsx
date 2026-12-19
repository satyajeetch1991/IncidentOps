import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, useData, notify } from "../../lib/api";
import { useAction } from "../../hooks/useAction";
import { useAuth } from "../../context/Auth";
import {
  Head,
  Gate,
  Badge,
  Empty,
  Field,
  date,
  states,
  human,
} from "../../components/common/Shared";
import { Button } from "../../components/ui/Button";
function Detail({ item, people }) {
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const path = "/incidents/" + item._id;
  const logs = useData(path + "/activity"),
    comments = useData(path + "/comments");
  const admin = user.role === "ADMIN",
    assigned = item.assignedEngineer?._id === user._id;
  const change = useAction(
    ({ suffix, input }) =>
      api.patch(path + suffix, { ...input, version: item.version }),
    () => notify("Incident updated"),
  );
  const comment = useAction(
    () => api.post(path + "/comments", { body }),
    () => {
      setBody("");
      notify("Comment added");
    },
  );
  const remaining = item.slaDeadline
    ? (new Date(item.slaDeadline) - new Date(item.resolvedAt || Date.now())) /
      3600000
    : null;
  return (
    <>
      <Head title={item.title} subtitle={item.incidentId}>
        {(admin || assigned || item.reportedBy?._id === user._id) && (
          <Button asChild variant="outline">
            <Link to={path + "/edit"}>Edit incident</Link>
          </Button>
        )}
      </Head>
      <div className="detailgrid">
        <div>
          <section className="panel pad">
            <div className="actions">
              <Badge value={item.severity} />
              <Badge value={item.status} />
            </div>
            <h2>Description</h2>
            <p className="preserve">{item.description}</p>
            {item.resolutionSummary && (
              <>
                <h2>Resolution</h2>
                <p>{item.resolutionSummary}</p>
              </>
            )}
            {item.rootCause && (
              <>
                <h2>Root cause</h2>
                <p>{item.rootCause}</p>
              </>
            )}
          </section>
          <section className="panel pad">
            <h2>Comments</h2>
            <Gate queries={[comments]}>
              {() =>
                comments.data.length ? (
                  comments.data.map((c) => (
                    <article key={c._id}>
                      <b>{c.actor?.name}</b> <small>{date(c.createdAt)}</small>
                      <p className="preserve">{c.body}</p>
                    </article>
                  ))
                ) : (
                  <Empty text="No comments yet." />
                )
              }
            </Gate>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                comment.mutate();
              }}
            >
              <Field label="Add a comment">
                <textarea
                  required
                  maxLength={3000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </Field>
              <Button disabled={!body.trim() || comment.isPending}>
                Post comment
              </Button>
            </form>
          </section>
          <section className="panel pad">
            <h2>Activity history</h2>
            <Gate queries={[logs]}>
              {() =>
                logs.data.map((a) => (
                  <article key={a._id}>
                    <b>{human(a.type)}</b>
                    <p>{a.details}</p>
                    <small>
                      {a.actor?.name} · {date(a.createdAt)}
                    </small>
                  </article>
                ))
              }
            </Gate>
          </section>
        </div>
        <div>
          <section className="panel pad">
            <h2>Incident details</h2>
            <dl>
              {Object.entries({
                Service: item.service?.name,
                Category: item.category,
                Reporter: item.reportedBy?.name,
                Assignee: item.assignedEngineer?.name || "Unassigned",
                Created: date(item.createdAt),
                Updated: date(item.updatedAt),
                "SLA deadline": item.slaDeadline
                  ? date(item.slaDeadline)
                  : "Pending calculation",
                "Resolution time remaining":
                  remaining == null
                    ? "—"
                    : Math.abs(remaining).toFixed(1) +
                      " h " +
                      (remaining < 0 ? "overdue" : "remaining"),
                Resolved: date(item.resolvedAt),
                Closed: date(item.closedAt),
              }).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          {admin && (
            <form
              className="panel pad"
              onSubmit={(e) => {
                e.preventDefault();
                const assignedEngineer = new FormData(e.target).get("engineer");
                if (
                  window.confirm(
                    "Assign this incident to the selected engineer?",
                  )
                )
                  change.mutate({
                    suffix: "/assign",
                    input: { assignedEngineer },
                  });
              }}
            >
              <Field label="Assign engineer">
                <select
                  name="engineer"
                  required
                  defaultValue={item.assignedEngineer?._id || ""}
                >
                  <option value="">Select an engineer</option>
                  {people
                    .filter((p) => p.active && p.role === "ENGINEER")
                    .map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Button disabled={change.isPending}>Save assignment</Button>
            </form>
          )}
          {(admin || assigned) && (
            <form
              className="panel pad"
              onSubmit={(e) => {
                e.preventDefault();
                if (window.confirm("Apply this status change?"))
                  change.mutate({
                    suffix: "/status",
                    input: Object.fromEntries(new FormData(e.target)),
                  });
              }}
            >
              <h2>Update status</h2>
              <p className="muted">
                Status changes require the Code0 lifecycle engine.
              </p>
              <Field label="New status">
                <select name="status">
                  {states
                    .filter((s) => s !== item.status)
                    .map((s) => (
                      <option key={s} value={s}>
                        {human(s)}
                      </option>
                    ))}
                </select>
              </Field>
              {[
                ["resolutionSummary", "Resolution summary"],
                ["rootCause", "Root cause"],
                ["reason", "Reopening reason"],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <textarea name={key} maxLength={2000} />
                </Field>
              ))}
              <Button disabled={change.isPending}>Change status</Button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
export function IncidentDetail() {
  const { id } = useParams();
  const item = useData("/incidents/" + id),
    people = useData("/users");
  return (
    <Gate queries={[item, people]}>
      {() => <Detail item={item.data} people={people.data} />}
    </Gate>
  );
}
