import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import {
  LayoutDashboard,
  Map,
  FolderKanban,
  ClipboardCheck,
  ChartColumn,
  Bell,
  ChevronDown,
  MapPin,
  Download,
  CalendarDays,
  Building2,
  Activity,
  CircleCheckBig,
  TriangleAlert,
  ArrowRight,
  Search,
  X,
  SlidersHorizontal,
  Languages,
  Database,
  ChevronRight,
  Landmark,
  FileSpreadsheet,
  Printer,
  Menu,
  Route,
  GraduationCap,
  Droplets,
  Hospital,
  HardHat,
  Check,
  Inbox,
} from "lucide-react";
import { nearestPointOnLine } from "@turf/nearest-point-on-line";
function access(v, records) {
  if (!v.verified || v.lat == null) return "Not Available";
  const nearest = records
    .filter(
      (r) =>
        r.kind === "Road" &&
        r.motorable === true &&
        r.verified &&
        ["LineString", "MultiLineString"].includes(r.geometry?.type),
    )
    .map((r) => ({
      name: r.name,
      d: nearestPointOnLine(r.geometry, [v.lng, v.lat], { units: "meters" })
        .properties.dist,
    }))
    .sort((a, b) => a.d - b.d)[0];
  return nearest
    ? nearest.name + " ? " + Math.round(nearest.d) + " m straight-line"
    : "Not Available";
}
import { Atlas, colors } from "./atlas";
import { fixtures } from "./demo";
import { api, Field, Importer, Review, exportSheet } from "./forms";
import { te } from "./te";
import "./style.css";
const NA = "Not Available",
  options = (a, k) =>
    [...new Set<string>(a.map((r) => r[k]).filter(Boolean))].sort();
const fields = {
  mandal: "Mandal",
  year: "Financial year",
  status: "Status",
  department: "Department",
  category: "Category",
  panchayat: "Gram Panchayat",
  contractor: "Contractor",
  grant: "Grant",
  officer: "Officer",
};
const queues = {
  "Pending bills": (r) => r.pending > 0,
  "Location Missing": (r) => !r.verified || (r.lat == null && !r.geometry),
  "Unresolved issues": (r) => r.issue,
  "Missing weekly reports": (r) =>
    !r.inspection || Date.now() - Date.parse(r.inspection) > 604800000,
  "Awaiting inspection": (r) => r.awaiting === true,
  "Road access gaps": (r) => r.kind === "Village" && r.motorable === false,
};
const graphs = [
  "0,32 9,29 18,23 27,25 36,15 45,19 54,11 63,12 72,6 81,10 90,3",
  "0,33 10,25 19,29 29,20 39,21 49,9 59,14 69,12 79,4 90,8",
  "0,32 10,27 20,28 30,19 40,22 50,13 60,16 70,7 80,9 90,2",
  "0,14 10,19 20,12 30,23 40,18 50,24 60,20 70,29 80,25 90,32",
];
function App() {
  const [session, set] = state<any>(null),
    [page, P] = state(0),
    [panel, D] = state(""),
    [detail, O] = state<any>(null),
    [filter, F] = state<any>({}),
    [query, Q] = state(""),
    [lang, T] = state(false),
    [error, E] = state(""),
    [limit, B] = state(15);
  const t = (n) => (lang ? te[n] || n : n);
  async function load() {
    try {
      const s = await api("state");
      if (s.demo)
        set({
          demo: true,
          records: fixtures,
          reports: [],
          role: "District Administrator",
          id: "DA",
        });
      else {
        set(s);
        if (s.role === "Engineering Assistant")
          localStorage.setItem("assigned", JSON.stringify(s));
        else localStorage.removeItem("assigned");
      }
      E("");
    } catch (e) {
      let a = localStorage.getItem("assigned");
      if (a) set(JSON.parse(a));
      E(e.message);
    }
  }
  useEffect(() => {
    load();
    let esc = (e) => {
      if (e.key === "Escape") D("");
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const logo = (
    <div className="brand">
      <img width="44" src="/logo.svg" />
      <div>
        ASR <span>ATLAS</span>
        <small>{t("Alluri Pragathi Patam")}</small>
      </div>
    </div>
  );
  if (!session || session.login)
    return (
      <main className="login">
        {logo}
        {session?.login && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(
                  "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                load();
              } catch (e) {
                E(e.message);
              }
            }}
          >
            <h2>Official sign in</h2>
            <input name="id" placeholder="User ID" required />
            <input
              name="password"
              placeholder="Password"
              type="password"
              required
            />
            <button className="primary">Sign in</button>
          </form>
        )}
        {error}
      </main>
    );
  let { records, reports, demo, role, id } = session;
  const nav = [
      "Overview",
      "GIS Atlas",
      "Projects",
      "Inspections",
      "Reports",
      ...(role === "Data Administrator" ? ["Data admin"] : []),
    ],
    icons = [
      LayoutDashboard,
      Map,
      FolderKanban,
      ClipboardCheck,
      ChartColumn,
      Database,
    ];
  const open = (r) => {
    O(r);
    D("Project details");
  };
  function go(i, f: any = { mandal: filter.mandal, year: filter.year }) {
    P(i);
    D("");
    F(f);
    Q("");
    B(15);
    window.scrollTo(0, 0);
  }
  const filters = (k) => (
    <label className="select" key={k}>
      {k === "mandal" ? <MapPin /> : k === "year" ? <CalendarDays /> : null}
      <select
        aria-label={fields[k]}
        value={filter[k] || ""}
        onChange={(e) => F({ ...filter, [k]: e.target.value })}
      >
        <option value="">
          {t(
            k === "mandal" ? "All mandals" : k === "year" ? "All years" : "All",
          ) + (k === "mandal" || k === "year" ? "" : " " + t(fields[k]))}
        </option>
        {options(records, k).map((v) => (
          <option key={v} value={v}>
            {t(v)}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  let shown = records.filter(
    (r) =>
      Object.keys(filter).every(
        (k) =>
          !filter[k] ||
          (k === "queue" ? queues[filter[k]](r) : r[k] === filter[k]),
      ) &&
      [r.name, r.id, r.mandal, r.village]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  let projects = shown.filter((r) => r.kind === "Project"),
    rows = page === 1 || filter.queue || filter.kind ? shown : projects;
  let stats = Object.keys(colors)
    .map((k) => ({ k, n: projects.filter((r) => r.status === k).length }))
    .filter((x) => x.n);
  let sum = 0,
    ring = stats
      .map(({ k, n }) => {
        let prev = sum;
        sum += (n / projects.length) * 360;
        return (
          colors[k] +
          " " +
          prev +
          "deg " +
          (sum - 0.9) +
          "deg, white " +
          (sum - 0.9) +
          "deg " +
          sum +
          "deg"
        );
      })
      .join(",");
  const drill = (k) => go(2, { ...filter, status: k });
  const cards = (
    <div className="cards">
      {["", "Ongoing", "Completed", "Delayed"].map((k, i) => {
        let Icon = [FolderKanban, Activity, CircleCheckBig, TriangleAlert][i],
          c = colors[k] || "#087966",
          n = k
            ? projects.filter((r) => r.status === k).length
            : projects.length;
        return (
          <button key={i} onClick={() => drill(k)}>
            <span style={{ color: c, background: c + "15" }}>
              <Icon size={23} />
            </span>
            <div>
              {t(k || "Total projects")}
              <strong>{projects.length ? n : "—"}</strong>
            </div>
            {demo && projects.length === 248 && (
              <svg viewBox="0 0 90 44" width="86">
                <defs>
                  <linearGradient id={"c" + i} x2="0" y2="1">
                    <stop stopColor={c} stopOpacity=".23" />
                    <stop offset="1" stopColor={c} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon
                  points={"0,44 " + graphs[i] + " 90,44"}
                  fill={"url(#c" + i + ")"}
                />
                <polyline
                  points={graphs[i]}
                  stroke={c}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
  const atlas = (
    <Atlas
      demo={demo}
      data={page === 0 ? projects : shown}
      t={t}
      go={() => go(1, filter)}
      full={page === 1}
      open={open}
    />
  );
  const breakdown = (
    <section className="break">
      <div className="sectionHead">
        <h2>{t("Project status")}</h2>
        <button className="link" onClick={() => go(4)}>
          <ChartColumn size={18} />
          {t("Reports")}
        </button>
      </div>
      <button
        className="ring"
        style={{
          background: ring ? "conic-gradient(" + ring + ")" : "#e7edec",
        }}
        onClick={() => drill("")}
      >
        <div>
          <strong>{projects.length || "—"}</strong>
          {t("Total projects")}
        </div>
      </button>
      <div className="distribution">
        {stats.map(({ n, k }) => (
          <button key={k} onClick={() => drill(k)}>
            <i style={{ background: colors[k] }} />
            {t(k)}
            <b>{n}</b>
            <span>{((100 * n) / projects.length).toFixed(1)}%</span>
          </button>
        ))}
        {!stats.length && NA}
      </div>
    </section>
  );
  const table = (
    <section className="table">
      <div className="sectionHead">
        <h2>
          {t(
            !page
              ? "Recent projects"
              : page === 1 || filter.queue
                ? "Records"
                : "Project register",
          )}
        </h2>
        {!page ? (
          <button className="link" onClick={() => go(2)}>
            {t("View all projects")} <ArrowRight size={16} />
          </button>
        ) : (
          <button
            className="link"
            onClick={() => go(page === 1 ? 2 : 1, filter)}
          >
            {t(page === 1 ? "Projects" : "GIS Atlas")} <ArrowRight size={16} />
          </button>
        )}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Project name",
                "Mandal",
                "Department",
                "Progress",
                "Status",
                "",
              ].map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, page ? limit : 5).map((r) => {
              let Icon =
                  {
                    Roads: Route,
                    Schools: GraduationCap,
                    Water: Droplets,
                    Health: Hospital,
                  }[r.category] || HardHat,
                c = colors[r.status] || "#586477";
              return (
                <tr key={r.id} onClick={() => open(r)}>
                  <td>
                    <button>
                      <span className="tile">
                        <Icon size={18} />
                      </span>
                      {r.name}
                    </button>
                  </td>
                  <td>{r.mandal}</td>
                  <td>{r.department || NA}</td>
                  <td>
                    {r.progress != null ? (
                      <div className="bar">
                        <span>
                          <i
                            style={{ width: r.progress + "%", background: c }}
                          />
                        </span>
                        {r.progress}%
                      </div>
                    ) : (
                      NA
                    )}
                  </td>
                  <td>
                    <em style={{ color: c, background: c + "13" }}>
                      ● {t(r.status || r.kind)}
                    </em>
                  </td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>{t("No matching records")}</p>}
      {!!page && rows.length > limit && (
        <button className="more" onClick={() => B(limit + 25)}>
          Show more
        </button>
      )}
    </section>
  );
  const links = nav.map((n, i) => {
    let Icon = icons[i];
    return (
      <button
        key={n}
        className={page === i ? "active" : ""}
        onClick={() => go(i)}
      >
        <Icon size={18} />
        {t(n)}
      </button>
    );
  });
  const action = async (path, b) => {
    await api(path, b);
    D("");
    await load();
  };
  const panels: any = {
    Menu: links,
    "Export report": (
      <>
        <p>
          {rows.length || NA} {t("Records")} · {demo ? "Demo data" : role}
        </p>
        <button className="outline" onClick={() => exportSheet(rows, demo)}>
          <FileSpreadsheet /> Excel (.xlsx)
        </button>
        <button
          className="outline"
          onClick={() => {
            D("");
            B(rows.length);
            P(4);
            setTimeout(() => window.print(), 300);
          }}
        >
          <Printer /> Print / Save PDF
        </button>
      </>
    ),
    Account: (
      <>
        <b>{id}</b>
        {role}
        {demo ? (
          <p>
            Isolated demo. All records, trends and mapped locations are
            illustrative. Official data is stored separately.
          </p>
        ) : (
          <button
            className="primary"
            onClick={async () => {
              await api("logout");
              localStorage.removeItem("assigned");
              location.reload();
            }}
          >
            Sign out
          </button>
        )}
      </>
    ),
    Language: (
      <>
        {["English", "తెలుగు"].map((l, i) => (
          <button
            className="outline"
            key={l}
            onClick={() => {
              T(!!i);
              D("");
            }}
          >
            {l}
            {!!i === lang && <Check />}
          </button>
        ))}
      </>
    ),
    "Needs attention": (
      <>
        <button className="outline" onClick={() => drill("Delayed")}>
          {t("Delayed")} · {stats.find((x) => x.k === "Delayed")?.n || NA}
        </button>
        {!demo &&
          Object.keys(queues).map((k) => (
            <button
              className="outline"
              key={k}
              onClick={() => go(2, { queue: k })}
            >
              {k} · {records.filter(queues[k]).length || NA}
            </button>
          ))}
      </>
    ),
    Filters: (
      <>
        {Object.keys(fields).map(filters)}
        <button className="primary" onClick={() => D("")}>
          Show results
        </button>
      </>
    ),
    "Project details": detail && (
      <>
        <h2>{detail.name}</h2>
        {Object.entries(detail)
          .filter(([k]) => !["slot", "geometry", "batch", "name"].includes(k))
          .map(([k, v]) => (
            <div className="pair" key={k}>
              {fields[k] || k}
              <b>{String(v ?? NA)}</b>
            </div>
          ))}
        {detail.kind === "Village" && (
          <>
            <p>Nearest verified motorable road ? {access(detail, records)}</p>
            Linked projects
            {!records.some((p) => p.village === detail.id) &&
              " ? None recorded"}
            {records
              .filter((p) => p.village === detail.id)
              .map((p) => (
                <button key={p.id} onClick={() => open(p)}>
                  {p.name}
                </button>
              ))}
          </>
        )}
        {!demo && role === "DEE / EE" && (
          <button
            className="primary"
            onClick={() => {
              let issue = prompt("Escalation reason");
              if (issue) action("escalate", { id: detail.id, issue });
            }}
          >
            Escalate
          </button>
        )}
        <button
          className="outline"
          onClick={() => go(1, { mandal: detail.mandal })}
        >
          Open mandal map
        </button>
      </>
    ),
  };
  return (
    <>
      <header>
        <div className="wrap">
          <button className="hamb" onClick={() => D("Menu")}>
            <Menu />
          </button>
          {logo}
          <nav>{links}</nav>
          <div className="tools">
            {demo && (
              <button className="demo" onClick={() => D("Account")}>
                Demo
              </button>
            )}
            <button aria-label="Language" onClick={() => D("Language")}>
              <Languages size={20} />
            </button>
            <button
              className="bell"
              aria-label="Alerts"
              onClick={() => D("Needs attention")}
            >
              <Bell size={21} />
            </button>
            <button className="profile" onClick={() => D("Account")}>
              <span>{id.slice(0, 2).toUpperCase()}</span>
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>{t(page ? nav[page] : "District overview")}</h1>
            <div className="subtitle">
              {t("Alluri Sitharama Raju District, Andhra Pradesh")}
            </div>
          </div>
          <div className="actions">
            {filters("mandal")}
            {filters("year")}
            <button className="primary" onClick={() => D("Export report")}>
              <Download size={17} />
              {t("Export report")}
            </button>
          </div>
        </div>
        {!!page && page !== 5 && (
          <div className="toolbar">
            <label>
              <Search size={17} />
              <input
                value={query}
                onChange={(e) => Q(e.target.value)}
                placeholder={t("Search by name or ID")}
              />
            </label>
            <button className="outline" onClick={() => D("Filters")}>
              <SlidersHorizontal size={16} />
              {t("Filters")}
            </button>
            {(Object.values(filter).some(Boolean) || query) && (
              <button className="link" onClick={() => go(page, {})}>
                {filter.queue || filter.status || "Clear filters"}{" "}
                <X size={15} />
              </button>
            )}
          </div>
        )}
        {!page && (
          <>
            {cards}
            <div className="grid">
              {atlas}
              {breakdown}
            </div>
            {table}
          </>
        )}
        {page === 1 && atlas}
        {[1, 2, 4].includes(page) && table}
        {page === 4 && (
          <section className="box">
            <h2>Financial summary</h2>
            {["budget", "released", "spent", "pending"].map((k) => (
              <div key={k} className="pair">
                {k}
                <b>
                  {projects.length && projects.every((r) => r[k] != null)
                    ? "₹ " +
                      projects
                        .reduce((n, r) => n + r[k], 0)
                        .toLocaleString("en-IN")
                    : NA}
                </b>
              </div>
            ))}
            <button className="link" onClick={() => D("Needs attention")}>
              Monitoring queues →
            </button>
          </section>
        )}
        {page === 3 &&
          (demo ? (
            <section className="box">
              <ClipboardCheck />
              <h2>Field inspections</h2>
              <p>
                Camera submissions are restricted to assigned engineers on the
                official server. No field photographs are included in this demo.
              </p>
            </section>
          ) : role === "Engineering Assistant" ? (
            <Field {...{ projects, reports, id, load }} />
          ) : (
            <Review {...{ reports, role, action }} />
          ))}
        {page === 5 && <Importer {...{ session, action }} />}
        {error && <p>{error}</p>}
        <footer>
          ASR ATLAS ·{" "}
          {demo ? "Isolated demo · Sample data only" : "Alluri Pragathi Patam"}
        </footer>
      </main>
      {panel && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) D("");
          }}
        >
          <section role="dialog" className="box modal">
            <div className="sectionHead">
              <h2>{t(panel)}</h2>
              <button aria-label="Close" onClick={() => D("")}>
                <X size={20} />
              </button>
            </div>
            {panels[panel]}
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
