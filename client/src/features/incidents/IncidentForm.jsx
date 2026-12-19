import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, useData, notify } from "../../lib/api";
import { useAction } from "../../hooks/useAction";
import { useAuth } from "../../context/Auth";
import { Navigate } from "react-router-dom";
import {
  Head,
  Gate,
  Field,
  severities,
  levels,
} from "../../components/common/Shared";
import { Button } from "../../components/ui/Button";
const schema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(5000),
  severity: z.enum(severities),
  category: z.string().min(1),
  service: z.string().min(1, "Select an active service"),
});
function Form({ item, services }) {
  const nav = useNavigate();
  const [initial] = useState(item);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: item
      ? { ...item, service: item.service?._id }
      : { severity: "P3", category: "Availability" },
  });
  const action = useAction(
    async (values) => {
      if (item && values.service === item.service?._id) delete values.service;
      return (
        item
          ? await api.patch("/incidents/" + item._id, {
              ...values,
              version: initial.version,
            })
          : await api.post("/incidents", values)
      ).data.data;
    },
    (data) => {
      notify(item ? "Incident updated" : "Incident reported");
      nav("/incidents/" + data._id);
    },
  );
  return (
    <form
      className="panel form"
      onSubmit={handleSubmit((v) => action.mutate(v))}
    >
      <Field label="Title" error={errors.title?.message}>
        <input
          {...register("title")}
          placeholder="Briefly describe the issue"
        />
      </Field>
      <Field label="Description" error={errors.description?.message}>
        <textarea rows="5" {...register("description")} />
      </Field>
      <div className="formgrid">
        <Field label="Affected service" error={errors.service?.message}>
          <select {...register("service")}>
            <option value="">Select a service</option>
            {services
              .filter((s) => s.active || s._id === item?.service?._id)
              .map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Category">
          <select {...register("category")}>
            {["Availability", "Performance", "Data", "Security", "Other"].map(
              (c) => (
                <option key={c}>{c}</option>
              ),
            )}
          </select>
        </Field>
        <Field label="Severity">
          <select {...register("severity")}>
            {severities.map((s) => (
              <option key={s} value={s}>
                {s} · {levels[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!services.some((s) => s.active) && (
        <p>Create or activate a service before reporting an incident.</p>
      )}
      <div className="actions">
        <Button disabled={action.isPending}>
          {item ? "Save changes" : "Report incident"}
        </Button>
        <Button asChild variant="outline">
          <Link to={item ? "/incidents/" + item._id : "/incidents"}>
            Cancel
          </Link>
        </Button>
      </div>
    </form>
  );
}
function Edit({ id, services }) {
  const item = useData("/incidents/" + id),
    { user } = useAuth();
  return (
    <Gate queries={[item]}>
      {() =>
        user.role === "ADMIN" ||
        [item.data.reportedBy?._id, item.data.assignedEngineer?._id].includes(
          user._id,
        ) ? (
          <Form item={item.data} services={services} />
        ) : (
          <Navigate to="/unauthorized" replace />
        )
      }
    </Gate>
  );
}
export function IncidentForm() {
  const { id } = useParams();
  const services = useData("/services");
  return (
    <>
      <Head
        title={id ? "Edit incident" : "Report an incident"}
        subtitle="Record the impact, affected service and priority."
      />
      <Gate queries={[services]}>
        {() =>
          id ? (
            <Edit id={id} services={services.data} />
          ) : (
            <Form services={services.data} />
          )
        }
      </Gate>
    </>
  );
}
