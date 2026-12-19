import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Workflow } from "lucide-react";
import { api, errorText } from "../../lib/api";
import { useAuth } from "../../context/Auth";
import { Brand } from "../../components/layout/Layout";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/common/Shared";
export function AuthPage({ registering = false }) {
  const nav = useNavigate(),
    auth = useAuth();
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(registering ? 12 : 1),
    ...(registering ? { name: z.string().trim().min(2).max(100) } : {}),
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  async function submit(input) {
    try {
      const r = await api.post(
        "/auth/" + (registering ? "register" : "login"),
        input,
      );
      auth.accept(r.data.data);
      nav("/");
    } catch (e) {
      setError("root", { message: errorText(e) });
    }
  }
  return (
    <div className="auth">
      <section className="authside">
        <Brand />
        <div className="authpitch">
          <Workflow size={38} />
          <h1>
            Report.
            <br />
            Respond.
            <br />
            <em>Resolve.</em>
          </h1>
          <p>Your team’s workspace for managing IT incidents.</p>
        </div>
        <small>IncidentOps · Operations workspace</small>
      </section>
      <section className="authform">
        <form onSubmit={handleSubmit(submit)}>
          <h1>
            {registering ? "Create an account" : "Sign in to IncidentOps"}
          </h1>
          <p>
            {registering
              ? "Join the workspace as an engineer."
              : "Enter your workspace credentials."}
          </p>
          {registering && (
            <Field label="Full name" error={errors.name?.message}>
              <input autoComplete="name" {...register("name")} />
            </Field>
          )}
          <Field label="Email address" error={errors.email?.message}>
            <input type="email" autoComplete="email" {...register("email")} />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <input
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              {...register("password")}
            />
          </Field>
          {errors.root && <p role="alert">{errors.root.message}</p>}
          <Button disabled={isSubmitting}>
            {registering ? "Create account" : "Sign in"}
            <ArrowRight size={16} />
          </Button>
          <p>
            {registering ? "Already registered?" : "New to IncidentOps?"}{" "}
            <Link to={registering ? "/login" : "/register"}>
              {registering ? "Sign in" : "Register as an engineer"}
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
}
