import { useData, api, notify } from "../../lib/api";
import { useAction } from "../../hooks/useAction";
import { useAuth } from "../../context/Auth";
import { Head, Gate, human } from "../../components/common/Shared";
import { Button } from "../../components/ui/Button";
export function Team() {
  const { user } = useAuth(),
    query = useData("/users");
  const change = useAction(
    (u) => api.patch("/users/" + u._id + "/status", { active: !u.active }),
    () => notify("Account updated"),
  );
  return (
    <>
      <Head
        title="Team directory"
        subtitle="View engineer availability and current workload."
      />
      <section className="panel scroll">
        <Gate queries={[query]}>
          {() => (
            <table>
              <thead>
                <tr>
                  {["Member", "Role", "Active incidents", "Account", ""].map(
                    (k) => (
                      <th key={k}>{k}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {query.data.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <b>{u.name}</b>
                      <small className="block">{u.email}</small>
                    </td>
                    <td>{human(u.role)}</td>
                    <td>{u.workload}</td>
                    <td>
                      <span
                        className={
                          "badge " + (u.active ? "RESOLVED" : "CLOSED")
                        }
                      >
                        {u.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      {user.role === "ADMIN" && u.role === "ENGINEER" && (
                        <Button
                          variant="outline"
                          disabled={change.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                (u.active ? "Deactivate " : "Activate ") +
                                  u.name +
                                  "?",
                              )
                            )
                              change.mutate(u);
                          }}
                        >
                          {u.active ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Gate>
      </section>
    </>
  );
}
