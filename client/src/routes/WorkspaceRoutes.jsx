import { Skeleton } from "../components/ui/Skeleton";
import { lazy, Suspense } from "react";
import { Navigate, Routes, Route, Link } from "react-router-dom";
import { useAuth } from "../context/Auth";
import { Layout } from "../components/layout/Layout";
import { AuthPage } from "../features/auth/AuthPage";
const Dashboard = lazy(() =>
  import("../features/dashboard/Dashboard").then((m) => ({
    default: m.Dashboard,
  })),
);
import { IncidentList } from "../features/incidents/IncidentList";
const IncidentDetail = lazy(() =>
  import("../features/incidents/IncidentDetail").then((module) => ({
    default: module.IncidentDetail,
  })),
);
import { IncidentForm } from "../features/incidents/IncidentForm";
import { Services } from "../features/services/Services";
import { Team } from "../features/team/Team";
import { Profile } from "../pages/Profile";
import { Toast, Head } from "../components/common/Shared";
function Message({ title }) {
  return (
    <main className="content">
      <Head title={title} />
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
export function WorkspaceRoutes() {
  const { user } = useAuth();
  return (
    <Suspense fallback={<Skeleton role="status" aria-label="Loading page" />}>
      <Routes>
        <Route
          path="/login"
          element={
            user ? <Navigate to="/" replace /> : <AuthPage key="login" />
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to="/" replace />
            ) : (
              <AuthPage key="register" registering />
            )
          }
        />
        <Route element={user ? <Layout /> : <Navigate to="/login" replace />}>
          <Route index element={<Dashboard />} />
          <Route path="analytics" element={<Dashboard analytics />} />
          <Route path="incidents" element={<IncidentList key="all" />} />
          <Route path="mine" element={<IncidentList mine key="mine" />} />
          <Route path="incidents/new" element={<IncidentForm />} />
          <Route path="incidents/:id" element={<IncidentDetail />} />
          <Route path="incidents/:id/edit" element={<IncidentForm />} />
          <Route path="services" element={<Services />} />
          <Route path="team" element={<Team />} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route
          path="/unauthorized"
          element={<Message title="Access restricted" />}
        />
        <Route path="*" element={<Message title="Page not found" />} />
      </Routes>
      <Toast />
    </Suspense>
  );
}
