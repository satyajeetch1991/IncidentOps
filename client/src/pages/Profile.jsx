import { api, useData, notify } from "../lib/api";
import { useAction } from "../hooks/useAction";
import { useAuth } from "../context/Auth";
import { Head, Gate, Field, human } from "../components/common/Shared";
import { Button } from "../components/ui/Button";
export function Profile() {
  const { setUser } = useAuth(),
    query = useData("/auth/me");
  const action = useAction(
    (name) => api.patch("/users/me", { name }),
    (r) => {
      setUser(r.data.data);
      notify("Profile updated");
    },
  );
  return (
    <>
      <Head title="My profile" />
      <Gate queries={[query]}>
        {() => (
          <form
            className="panel form"
            onSubmit={(e) => {
              e.preventDefault();
              action.mutate(new FormData(e.target).get("name"));
            }}
          >
            <Field label="Full name">
              <input
                name="name"
                required
                minLength="2"
                maxLength="100"
                defaultValue={query.data.name}
              />
            </Field>
            <Field label="Email">
              <input readOnly value={query.data.email} />
            </Field>
            <Field label="Role">
              <input readOnly value={human(query.data.role)} />
            </Field>
            <Button disabled={action.isPending}>Save changes</Button>
          </form>
        )}
      </Gate>
    </>
  );
}
