import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, SlidersHorizontal, Plus, ArrowUpRight } from "lucide-react";
import { useData } from "../../lib/api";
import { useAuth } from "../../context/Auth";
import {
  Head,
  Gate,
  Empty,
  Badge,
  states,
  severities,
  human,
  levels,
} from "../../components/common/Shared";
import { Button } from "../../components/ui/Button";
export function ReportButton() {
  return (
    <Button asChild>
      <Link to="/incidents/new">
        <Plus size={16} />
        Report incident
      </Link>
    </Button>
  );
}
export function IncidentTable({ items }) {
  if (!items.length) return <Empty text="No incidents match this view." />;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Incident",
              "Severity",
              "Status",
              "Service",
              "Assigned to",
              "",
            ].map((s) => (
              <th key={s}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i._id}>
              <td>
                <Link className="record" to={"/incidents/" + i._id}>
                  <small>{i.incidentId}</small>
                  {i.title}
                </Link>
              </td>
              <td>
                <Badge value={i.severity} />
              </td>
              <td>
                <Badge value={i.status} />
              </td>
              <td>{i.service?.name}</td>
              <td>{i.assignedEngineer?.name || "Unassigned"}</td>
              <td>
                <Link
                  aria-label={"View " + i.incidentId}
                  to={"/incidents/" + i._id}
                >
                  <ArrowUpRight size={15} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function IncidentList({ mine = false }) {
  const { user } = useAuth();
  const [filters, set] = useState({}),
    [page, pageTo] = useState(1),
    [more, expand] = useState(false);
  const people = useData("/users"),
    services = useData("/services");
  const query = useData("/incidents", {
    ...filters,
    ...(mine ? { assignedEngineer: user._id } : {}),
    page,
  });
  function update(key, value) {
    set({ ...filters, [key]: value || undefined });
    pageTo(1);
  }
  function select(key, label, items) {
    return (
      <label className="filter">
        {label}
        <select
          value={filters[key] || ""}
          onChange={(e) => update(key, e.target.value)}
        >
          <option value="">All</option>
          {items.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <Head
        title={mine ? "My incidents" : "All incidents"}
        subtitle={
          mine
            ? "Incidents assigned to you."
            : "Search and manage reported incidents."
        }
      >
        <ReportButton />
      </Head>
      <section className="panel">
        <div className="tools">
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Search incidents"
              placeholder="Search by ID or title"
              value={filters.q || ""}
              onChange={(e) => update("q", e.target.value)}
            />
          </label>
          <Button variant="outline" onClick={() => expand(!more)}>
            <SlidersHorizontal size={15} />
            Filters
          </Button>
        </div>
        {more && (
          <div className="filters">
            {select(
              "status",
              "Status",
              states.map((s) => [s, human(s)]),
            )}
            {select(
              "severity",
              "Severity",
              severities.map((s) => [s, levels[s]]),
            )}
            {select(
              "service",
              "Service",
              (services.data || []).map((s) => [s._id, s.name]),
            )}
            {!mine &&
              select(
                "assignedEngineer",
                "Assignee",
                (people.data || [])
                  .filter((u) => u.role === "ENGINEER")
                  .map((u) => [u._id, u.name]),
              )}
            {select(
              "sla",
              "SLA",
              ["pending", "overdue", "within"].map((s) => [s, human(s)]),
            )}
            <label className="filter">
              Sort
              <select
                value={filters.sort || "newest"}
                onChange={(e) => update("sort", e.target.value)}
              >
                {["newest", "oldest", "severity"].map((s) => (
                  <option key={s} value={s}>
                    {human(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <Gate queries={[query, ...(more ? [people, services] : [])]}>
          {() => (
            <>
              <IncidentTable items={query.data.items} />
              <footer className="pagination">
                <span>
                  {query.data.total} incidents · Page {page}
                </span>
                <Button
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => pageTo(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={page * query.data.limit >= query.data.total}
                  onClick={() => pageTo(page + 1)}
                >
                  Next
                </Button>
              </footer>
            </>
          )}
        </Gate>
      </section>
    </>
  );
}
