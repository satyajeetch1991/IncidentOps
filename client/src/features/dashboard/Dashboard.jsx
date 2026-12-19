import { Link } from "react-router-dom";
import {
  Layers3,
  Activity,
  ShieldAlert,
  CircleCheck,
  Timer,
  Target,
  ArrowRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import { useData } from "../../lib/api";
import {
  Head,
  Gate,
  Empty,
  levels,
  human,
} from "../../components/common/Shared";
import { ReportButton, IncidentTable } from "../incidents/IncidentList";
const colors = ["#6654d9", "#9790eb", "#67aba6", "#e7b760", "#9aa6bc"];
function ChartPanel({ title, aside, children }) {
  return (
    <section className="panel chart">
      <header>
        <h2>{title}</h2>
        {aside && <small>{aside}</small>}
      </header>
      {children}
    </section>
  );
}
function Distribution({ rows }) {
  if (!rows.length) return <Empty text="No severity data yet." />;
  return (
    <div className="donut">
      <ResponsiveContainer width="55%" height={180}>
        <PieChart>
          <Pie
            data={rows}
            dataKey="count"
            nameKey="_id"
            innerRadius="64%"
            outerRadius="86%"
            paddingAngle={2}
          >
            {rows.map((r, i) => (
              <Cell key={r._id} fill={colors[i]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div className="legend">
        {rows.map((r, i) => (
          <div key={r._id}>
            <i style={{ background: colors[i] }} />
            {levels[r._id]} <b>{r.count}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
function Bars({ rows }) {
  return rows.length ? (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={rows} layout="vertical" margin={{ left: 18, right: 24 }}>
        <XAxis type="number" allowDecimals={false} />
        <YAxis
          type="category"
          width={105}
          dataKey="name"
          tick={{ fontSize: 11 }}
        />
        <Tooltip />
        <Bar dataKey="count" fill={colors[0]} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  ) : (
    <Empty text="No incidents to summarize." />
  );
}
export function Dashboard({ analytics = false }) {
  const overview = useData("/analytics/overview"),
    trend = useData("/analytics/trends"),
    severity = useData("/analytics/severity"),
    services = useData("/analytics/services"),
    recent = useData("/incidents", { limit: 5 });
  return (
    <>
      <Head
        title={analytics ? "Incident analytics" : "Operations overview"}
        subtitle={
          analytics
            ? "Resolution performance and incident distribution."
            : "A current view of incidents across your services."
        }
      >
        <ReportButton />
      </Head>
      <Gate queries={[overview]}>
        {() => {
          const d = overview.data;
          const stats = [
            ["Total incidents", d.total, Layers3],
            ["Active incidents", d.active, Activity],
            ["Critical incidents", d.critical, ShieldAlert],
            ["Resolved & closed", d.resolved, CircleCheck],
            [
              "Mean time to resolve",
              d.mttrHours == null ? "—" : d.mttrHours.toFixed(1) + " h",
              Timer,
            ],
            [
              "SLA compliance",
              d.compliance == null ? "—" : d.compliance.toFixed(1) + "%",
              Target,
            ],
          ];
          return (
            <div className="stats">
              {stats.map(([label, value, Icon], i) => (
                <section className={"stat tone" + i} key={label}>
                  <Icon size={17} />
                  <span>{label}</span>
                  <strong>{value}</strong>
                </section>
              ))}
            </div>
          );
        }}
      </Gate>
      <div className="charts">
        <ChartPanel title="Incident trend" aside="Last 30 days · UTC">
          <Gate queries={[trend]}>
            {() => (
              <ResponsiveContainer width="100%" height={205}>
                <AreaChart
                  data={trend.data}
                  margin={{ left: -24, right: 12, top: 12 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#e9edf3"
                    strokeDasharray="3 4"
                  />
                  <XAxis
                    dataKey="_id"
                    tickFormatter={(s) => s.slice(5)}
                    minTickGap={24}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Reported incidents"
                    stroke={colors[0]}
                    strokeWidth={2.5}
                    fill="#eeebff"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Gate>
        </ChartPanel>
        <ChartPanel title="Severity distribution" aside="All time">
          <Gate queries={[severity]}>
            {() => <Distribution rows={severity.data} />}
          </Gate>
        </ChartPanel>
      </div>
      {analytics ? (
        <div className="charts">
          <ChartPanel title="Incidents by service">
            <Gate queries={[services]}>
              {() => <Bars rows={services.data} />}
            </Gate>
          </ChartPanel>
          <ChartPanel title="Incidents by status">
            <Gate queries={[overview]}>
              {() => (
                <Bars
                  rows={overview.data.status.map((r) => ({
                    ...r,
                    name: human(r._id),
                  }))}
                />
              )}
            </Gate>
          </ChartPanel>
        </div>
      ) : (
        <section className="panel">
          <header>
            <h2>Recent incidents</h2>
            <Link to="/incidents">
              View all <ArrowRight size={14} />
            </Link>
          </header>
          <Gate queries={[recent]}>
            {() => <IncidentTable items={recent.data.items} />}
          </Gate>
        </section>
      )}
    </>
  );
}
