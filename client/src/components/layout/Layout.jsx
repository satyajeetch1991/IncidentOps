import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import {
  Activity,
  LayoutDashboard,
  Layers3,
  ListChecks,
  Server,
  Users,
  ChartNoAxesCombined,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  LogOut,
  UserRound,
  Menu,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/Auth";
export function Brand() {
  return (
    <div className="brand">
      <span className="brandmark">
        <Activity size={23} />
      </span>
      Incident<span className="brandops">Ops</span>
    </div>
  );
}
const groups = [
  [
    "Workspace",
    [
      ["/", "Overview", LayoutDashboard],
      ["/incidents", "All incidents", Layers3],
      ["/mine", "My incidents", ListChecks],
    ],
  ],
  [
    "Operations",
    [
      ["/services", "Services", Server],
      ["/team", "Team", Users],
      ["/analytics", "Analytics", ChartNoAxesCombined],
    ],
  ],
];
export function Layout() {
  const { user, logout } = useAuth();
  const [open, set] = useState(false);
  const [compact, shrink] = useState(false);
  const loc = useLocation();
  const section =
    groups
      .flatMap((g) => g[1])
      .find(([path]) =>
        path === "/" ? loc.pathname === "/" : loc.pathname.startsWith(path),
      )?.[1] || "Profile";
  return (
    <div
      className={
        "shell " + (compact ? "compact " : "") + (open ? "drawer" : "")
      }
    >
      <aside>
        <Brand />
        {groups.map(([name, links]) => (
          <section key={name}>
            <h2>{name}</h2>
            {links.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                end={path === "/"}
                to={path}
                title={label}
                onClick={() => set(false)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </section>
        ))}
        <div className="sidefoot">
          <NavLink to="/profile" onClick={() => set(false)}>
            <UserRound size={17} />
            <span>
              {user.name}
              <small>{user.role.toLowerCase()}</small>
            </span>
          </NavLink>
          <button onClick={() => logout().catch(() => {})} title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      {open && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => set(false)}
        />
      )}
      <main>
        <div className="topbar">
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => set(true)}
          >
            <Menu size={20} />
          </button>
          <button
            className="desktop"
            aria-label="Toggle sidebar"
            onClick={() => shrink(!compact)}
          >
            {compact ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>
          <span>Workspace</span>
          <ChevronRight size={14} />
          <strong>{section}</strong>
          <Link to="/profile" className="avatar">
            {user.name.slice(0, 1).toUpperCase()}
          </Link>
        </div>
        <div className="content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
