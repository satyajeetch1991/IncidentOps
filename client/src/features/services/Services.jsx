import { useState } from "react";
import { Server, Plus, Pencil } from "lucide-react";
import { api, useData, notify } from "../../lib/api";
import { useAction } from "../../hooks/useAction";
import { useAuth } from "../../context/Auth";
import { Head, Gate, Empty, Field } from "../../components/common/Shared";
import { Button } from "../../components/ui/Button";
export function Services() {
  const list = useData("/services"),
    stats = useData("/analytics/services");
  const { user } = useAuth();
  const admin = user.role === "ADMIN";
  const [editing, set] = useState(null);
  const save = useAction(
    ({ id, values }) =>
      id ? api.patch("/services/" + id, values) : api.post("/services", values),
    () => {
      set(null);
      notify("Service saved");
    },
  );
  return (
    <>
      <Head
        title="Service catalog"
        subtitle="Manage the services your team supports."
      >
        {admin && (
          <Button onClick={() => set({})}>
            <Plus size={16} />
            New service
          </Button>
        )}
      </Head>
      {editing && (
        <form
          key={editing._id || "new"}
          className="panel form"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({
              id: editing._id,
              values: Object.fromEntries(new FormData(e.target)),
            });
          }}
        >
          <h2>{editing._id ? "Edit service" : "New service"}</h2>
          <Field label="Name">
            <input
              name="name"
              required
              minLength="2"
              maxLength="100"
              defaultValue={editing.name}
            />
          </Field>
          <Field label="Description">
            <textarea
              name="description"
              maxLength="500"
              defaultValue={editing.description}
            />
          </Field>
          <div className="actions">
            <Button disabled={save.isPending}>Save service</Button>
            <Button variant="outline" type="button" onClick={() => set(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <Gate queries={[list, stats]}>
        {() =>
          list.data.length ? (
            <div className="catalog">
              {list.data.map((s) => (
                <section className="panel pad service" key={s._id}>
                  <div className="actions">
                    <Server size={22} />
                    <span
                      className={"badge " + (s.active ? "RESOLVED" : "CLOSED")}
                    >
                      {s.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <h2>{s.name}</h2>
                  {s.description && <p>{s.description}</p>}
                  <small>
                    {stats.data.find((r) => r._id === s._id)?.count || 0}{" "}
                    incidents
                  </small>
                  {admin && (
                    <footer className="actions">
                      <Button variant="outline" onClick={() => set(s)}>
                        <Pencil size={14} /> Edit
                      </Button>
                      <Button
                        variant="quiet"
                        disabled={save.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              (s.active ? "Deactivate " : "Activate ") +
                                s.name +
                                "?",
                            )
                          )
                            save.mutate({
                              id: s._id,
                              values: { active: !s.active },
                            });
                        }}
                      >
                        {s.active ? "Deactivate" : "Activate"}
                      </Button>
                    </footer>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <section className="panel">
              <Empty
                text={
                  admin
                    ? "No services yet. Create a service to start reporting incidents."
                    : "No services yet. An administrator can add a service."
                }
              />
            </section>
          )
        }
      </Gate>
    </>
  );
}
