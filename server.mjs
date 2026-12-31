import { compare } from "./compare.mjs";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
const demo = process.argv.includes("--demo"),
  db = new DatabaseSync(demo ? ":memory:" : "atlas.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,role TEXT,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,data TEXT);
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,project TEXT REFERENCES records(id),data TEXT);
CREATE TABLE IF NOT EXISTS audit(at TEXT,user TEXT,action TEXT,data TEXT);`);
const roles = [
  "Data Administrator",
  "District Administrator",
  "Engineering Assistant",
  "AE / AEE",
  "DEE / EE",
];
const run = (s, ...a) => db.prepare(s).run(...a),
  all = (s, ...a) => db.prepare(s).all(...a);
if (process.argv[2] === "user") {
  const [, , , id, role] = process.argv,
    salt = randomBytes(24).toString("hex"),
    pw = process.env.ATLAS_PASSWORD;
  if (!id || !roles.includes(role) || !pw || pw.length < 12)
    throw Error("Check username, role and ATLAS_PASSWORD (12+ characters)");
  run(
    "INSERT OR REPLACE INTO users VALUES(?,?,?,?)",
    id,
    role,
    salt,
    scryptSync(pw, salt, 64),
  );
  run(
    "INSERT INTO audit VALUES(datetime('now'),?,?,?)",
    "local operator",
    "set user",
    JSON.stringify({ id, role }),
  );
  process.exit();
}
const sessions = new Map(),
  attempts = new Map();
const check = (v, msg = "Access denied") => {
  if (!v) throw Error(msg);
};
const rows = (t) => all("SELECT data FROM " + t).map((r) => JSON.parse(r.data));
const validate = (r) => {
  check(
    typeof r.id === "string" && r.id.trim() && r.name && r.mandal && r.source,
    "Missing required field",
  );
  check(
    ["Project", "Village", "Road", "Asset", "Boundary", "Incident"].includes(
      r.kind,
    ),
    "Invalid kind",
  );
  if (r.kind === "Project")
    check(
      [
        "Proposed",
        "Sanctioned",
        "Ongoing",
        "Delayed",
        "Completed",
        "On Hold",
        "Cancelled",
      ].includes(r.status),
      "Invalid status",
    );
  for (let k of ["budget", "released", "spent", "pending", "progress"])
    if (r[k] != null)
      check(
        Number.isFinite(r[k]) && r[k] >= 0 && (k != "progress" || r[k] <= 100),
        "Invalid " + k,
      );
  if (r.lat != null || r.lng != null)
    check(
      Number.isFinite(r.lat) &&
        Number.isFinite(r.lng) &&
        Math.abs(r.lat) <= 90 &&
        Math.abs(r.lng) <= 180 &&
        r.verified === true,
      "Unverified coordinates",
    );
  if (r.geometry)
    check(
      r.verified === true &&
        [
          "LineString",
          "MultiLineString",
          "Polygon",
          "MultiPolygon",
          "Point",
        ].includes(r.geometry.type) &&
        Array.isArray(r.geometry.coordinates),
      "Invalid geometry",
    );
};
createServer(async (q, s) => {
  const url = q.url.split("?")[0];
  s.setHeader("X-Content-Type-Options", "nosniff");
  s.setHeader("Cache-Control", "no-store");
  if (!url.startsWith("/api/")) {
    const file = url === "/" ? "/index.html" : url;
    try {
      check(
        /^\/(assets\/[\w.-]+|index.html|sw.js|manifest.webmanifest|logo.svg)$/.test(
          file,
        ) && !file.includes(".."),
      );
      const b = readFileSync("dist" + file);
      s.setHeader(
        "Content-Type",
        {
          ".js": "text/javascript",
          ".css": "text/css",
          ".html": "text/html",
          ".webmanifest": "application/manifest+json",
          ".svg": "image/svg+xml",
          ".woff2": "font/woff2",
        }[extname(file)] || "application/octet-stream",
      );
      return s.end(b);
    } catch {
      return s.writeHead(404).end();
    }
  }
  s.setHeader("Content-Type", "application/json");
  const send = (o) => s.end(JSON.stringify(o));
  try {
    check(
      q.method === "POST" &&
        q.headers["content-type"] === "application/json" &&
        (!q.headers.origin ||
          new URL(q.headers.origin).host === q.headers.host),
    );
    let body = "";
    q.setEncoding("utf8");
    for await (const chunk of q) {
      body += chunk;
      check(body.length < 12000000, "Request too large");
    }
    const b = JSON.parse(body),
      token = q.headers.cookie?.match(/(?:^|; )atlas=([a-f0-9]+)/)?.[1],
      u = sessions.get(token);
    if (demo) return send({ demo: true });
    if (url === "/api/login") {
      const ip = q.socket.remoteAddress,
        now = Date.now(),
        a = (attempts.get(ip) || []).filter((x) => now - x < 60000);
      check(a.length < 8, "Try again in a minute");
      attempts.set(ip, [...a, now]);
      const r = all("SELECT * FROM users WHERE id=?", b.id)[0];
      check(
        r && timingSafeEqual(scryptSync(b.password, r.salt, 64), r.hash),
        "Invalid login",
      );
      const key = randomBytes(32).toString("hex");
      sessions.set(key, { id: r.id, role: r.role, expires: now + 28800000 });
      s.setHeader(
        "Set-Cookie",
        "atlas=" +
          key +
          "; HttpOnly; SameSite=Strict; Path=/" +
          (process.env.HTTPS ? " ; Secure" : ""),
      );
      return send(true);
    }
    if (url === "/api/logout") {
      sessions.delete(token);
      return send(true);
    }
    if (!u || u.expires < Date.now()) return send({ login: true });
    const { id, role } = u,
      admin = role === roles[0],
      field = role === roles[2];
    const records = rows("records").filter(
      (x) => !field || (x.assigned === id && x.kind === "Project"),
    );
    const reports = rows("reports").filter(
      (x) => !field || records.some((r) => r.id === x.project),
    );
    if (url === "/api/state")
      return send({
        id,
        role,
        records,
        reports,
        history: admin
          ? all(
              "SELECT at,user,action,json_extract(data,'$.batch') batch FROM audit ORDER BY rowid DESC LIMIT 100",
            )
          : [],
      });
    const at = new Date().toISOString();
    let finding;
    if (url === "/api/compare") {
      const current = reports.find((x) => x.id === b.id);
      check(
        role === roles[3] && current && !current.decision && !current.finding,
      );
      const prev = reports
        .filter(
          (r) =>
            r.project === current.project &&
            r.decision === "Accept" &&
            r.captured < current.captured,
        )
        .sort((a, b) => b.captured.localeCompare(a.captured))[0];
      check(prev, "No earlier approved photo");
      finding = await compare(prev, current);
    }
    let audit = b;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (finding || url === "/api/advice") {
        const old = rows("reports").find((x) => x.id === b.id);
        check(role === roles[3] && old && !old.decision && !old.advice);
        if (!finding)
          check(
            old.finding &&
              ["Accept", "Correct", "Reject"].includes(b.choice) &&
              b.remarks,
          );
        else check(!old.finding);
        audit = { old, b, finding };
        run(
          "UPDATE reports SET data=? WHERE id=?",
          JSON.stringify(
            finding
              ? { ...old, finding }
              : {
                  ...old,
                  advice: {
                    choice: b.choice,
                    remarks: b.remarks,
                    reviewer: id,
                    at,
                  },
                },
          ),
          old.id,
        );
      } else if (url === "/api/import") {
        check(admin);
        const batch = randomBytes(10).toString("hex");
        for (const [i, r] of b.rows.entries()) {
          try {
            check(
              !r.slot &&
                Object.entries(r).every(
                  ([k, v]) =>
                    k === "geometry" ||
                    ["string", "boolean", "number"].includes(typeof v),
                ),
              "Invalid fields",
            );
            validate(r);
            run(
              "INSERT INTO records VALUES(?,?)",
              r.id,
              JSON.stringify({ ...r, batch, updated: at }),
            );
          } catch (e) {
            throw Error("Row " + (i + 1) + ": " + e.message);
          }
        }
        audit = { batch, rows: b.rows };
      } else if (url === "/api/rollback") {
        check(admin);
        audit = {
          batch: b.batch,
          previous: records.filter((r) => r.batch === b.batch),
        };
        check(audit.previous.length);
        run(
          "DELETE FROM records WHERE json_extract(data,'$.batch')=?",
          b.batch,
        );
      } else if (url === "/api/report") {
        const p = records.find((x) => x.id === b.project);
        check(
          field &&
            p &&
            b.user === id &&
            b.photo?.startsWith("data:image/jpeg;base64,") &&
            typeof b.id === "string",
        );
        if (!reports.some((x) => x.id === b.id && x.user === id)) {
          check(
            p.updated === b.version,
            "Project changed. Review before resubmitting.",
          );
          check(
            Number.isFinite(b.progress) &&
              b.progress >= 0 &&
              b.progress <= 100 &&
              (b.spent == null || (Number.isFinite(b.spent) && b.spent >= 0)) &&
              Number.isFinite(Date.parse(b.captured)) &&
              Number.isFinite(b.accuracy) &&
              Number.isFinite(b.lat) &&
              Number.isFinite(b.lng),
          );
          run(
            "INSERT INTO reports VALUES(?,?,?)",
            b.id,
            p.id,
            JSON.stringify({
              ...b,
              finding: null,
              advice: null,
              decision: null,
              uploaded: at,
            }),
          );
        }
      } else if (url === "/api/review") {
        const old = reports.find((x) => x.id === b.id);
        check(
          role === roles[3] &&
            old &&
            !old.decision &&
            (!old.finding || old.advice) &&
            ["Accept", "Correct", "Reject"].includes(b.decision) &&
            b.remarks,
        );
        audit = { old, b };
        run(
          "UPDATE reports SET data=? WHERE id=?",
          JSON.stringify({
            ...old,
            decision: b.decision,
            reviewer: id,
            remarks: b.remarks,
            reviewed: at,
          }),
          old.id,
        );
        if (b.decision === "Accept") {
          const p = records.find((x) => x.id === old.project);
          check(p.updated === old.version, "Project changed");
          audit.previous = p;
          run(
            "UPDATE records SET data=? WHERE id=?",
            JSON.stringify({
              ...p,
              progress: old.progress,
              spent: old.spent ?? p.spent,
              inspection: old.captured,
              issue: old.issue,
              updated: at,
            }),
            p.id,
          );
        }
      } else if (url === "/api/escalate") {
        const p = records.find((x) => x.id === b.id);
        check(role === roles[4] && p && b.issue);
        audit = { previous: p, b };
        run(
          "UPDATE records SET data=? WHERE id=?",
          JSON.stringify({ ...p, issue: b.issue, updated: at }),
          p.id,
        );
      } else throw Error("Unknown operation");
      run(
        "INSERT INTO audit VALUES(?,?,?,?)",
        at,
        id,
        url.slice(5),
        JSON.stringify(audit),
      );
      db.exec("COMMIT");
      send(true);
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } catch (e) {
    s.statusCode = 400;
    send({ error: e.message });
  }
}).listen(Number(process.env.PORT) || (demo ? 4173 : 4174), "127.0.0.1", () =>
  console.log(demo ? "Demo on 4173" : "Atlas server ready"),
);
