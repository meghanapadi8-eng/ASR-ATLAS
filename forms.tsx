import React, { useState as state, useEffect, useRef } from "react";
import Papa from "papaparse";
export async function api(path, data = {}) {
  let r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  let j = await r.json();
  if (j.error) throw Error(j.error);
  if (j.login && path !== "state") throw Error("Please sign in again");
  return j;
}
const workbook = async () => new (await import("exceljs")).Workbook();
export async function exportSheet(rows, demo) {
  let w = await workbook(),
    s = w.addWorksheet(demo ? "DEMO ONLY" : "ASR Atlas");
  s.columns = [...new Set<string>(rows.flatMap(Object.keys))]
    .filter((k) => !["geometry", "slot"].includes(k))
    .map((k) => ({ header: k, key: k, width: 22 }));
  s.addRows(rows);
  s.getRow(1).font = { bold: true };
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([await w.xlsx.writeBuffer()]));
  a.download = demo ? "Demo-projects.xlsx" : "ASR.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Importer({ session, action }) {
  const [rows, R] = state([]),
    [error, E] = state(""),
    [source, S] = state("");
  async function parse(f) {
    R([]);
    E("");
    try {
      let a;
      if (f.name.endsWith(".xlsx")) {
        let w = await workbook();
        await w.xlsx.load(await f.arrayBuffer());
        let [_, head, ...values] = w.worksheets[0].getSheetValues() as any[];
        a = values
          .filter(Boolean)
          .map((row) =>
            Object.fromEntries(Object.keys(head).map((k) => [head[k], row[k]])),
          );
      } else if (f.name.endsWith(".csv")) {
        let result = Papa.parse(await f.text(), {
          header: true,
          skipEmptyLines: true,
        });
        if (result.errors.length) throw Error(JSON.stringify(result.errors[0]));
        a = result.data;
      } else
        a = JSON.parse(await f.text()).features.map(
          ({ properties, geometry }) =>
            geometry?.type === "Point"
              ? {
                  ...properties,
                  lng: geometry.coordinates[0],
                  lat: geometry.coordinates[1],
                }
              : { ...properties, geometry },
        );
      let seen = new Set(session.records.map((r) => r.id));
      for (let [i, r] of a.entries()) {
        for (let k of Object.keys(r)) {
          if (r[k] === "" || r[k] == null) delete r[k];
          else if (
            [
              "lat",
              "lng",
              "progress",
              "spent",
              "budget",
              "released",
              "pending",
            ].includes(k)
          )
            r[k] = Number(r[k]);
          else if (["verified", "motorable", "awaiting"].includes(k)) {
            if (!["true", "false"].includes(String(r[k]).toLowerCase()))
              throw Error("Row " + (i + 1) + " invalid boolean");
            r[k] = String(r[k]).toLowerCase() === "true";
          } else if (k !== "geometry") r[k] = String(r[k]);
        }
        if (!r.id || !r.name || !r.mandal || !r.kind || seen.has(r.id))
          throw Error("Row " + (i + 1) + " missing fields or duplicate ID");
        seen.add(r.id);
      }
      R(a);
    } catch (e) {
      E(e.message);
    }
  }
  return (
    <section className="box">
      <h2>Import authorised records</h2>
      <p>
        Required columns — id, name, mandal, kind and status for projects. Only
        include approved coordinates with verified=true.
      </p>
      <input
        placeholder="Source reference"
        value={source}
        onChange={(e) => S(e.target.value)}
      />
      <input
        type="file"
        accept=".csv,.xlsx,.geojson"
        onChange={(e) => parse(e.target.files[0])}
      />
      {!!rows.length && (
        <>
          <pre style={{ overflow: "auto" }}>
            {JSON.stringify(rows.slice(0, 5), null, 2)}
          </pre>
          <button
            className="primary"
            disabled={!source.trim()}
            onClick={() =>
              action("import", { rows: rows.map((r) => ({ ...r, source })) })
                .then(() => R([]))
                .catch((e) => E(e.message))
            }
          >
            Import {rows.length} records
          </button>
        </>
      )}
      {error}
      <h2>History</h2>
      {session.history.map((r, i) => (
        <div key={i} className="pair">
          {r.at} {r.user} · {r.action}
          {r.action === "import" &&
            session.records.some((p) => p.batch === r.batch) && (
              <button
                onClick={() =>
                  confirm("Roll back batch?") &&
                  action("rollback", r).catch((e) => E(e.message))
                }
              >
                Roll back
              </button>
            )}
        </div>
      ))}
    </section>
  );
}
function queue(method, key?: any) {
  return new Promise<any>((resolve, reject) => {
    let req = indexedDB.open("atlas-queue", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("pending", { keyPath: "id" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      let db = req.result,
        tx = db.transaction("pending", "readwrite"),
        store = tx.objectStore("pending"),
        r = method === "getAll" ? store.getAll() : store[method](key);
      tx.oncomplete = () => {
        resolve(r.result);
        db.close();
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
export function Field({ projects, reports, id, load }) {
  let v = useRef<HTMLVideoElement>(null),
    [shot, A] = state<any>(),
    [msg, M] = state(""),
    [project, P] = state(""),
    [overlay, T] = state(false);
  let prev = reports
    .filter((r) => r.project === project && r.decision === "Accept")
    .at(-1);
  function stop() {
    (v.current?.srcObject as MediaStream)?.getTracks().forEach((t) => t.stop());
  }
  async function sync() {
    try {
      let list = (await queue("getAll")).filter((r) => r.user === id);
      if (!list.length) return;
      M("Syncing");
      for (let r of list) {
        if ((await api("report", r)) !== true)
          throw Error("Missing confirmation");
        await queue("delete", r.id);
      }
      M("Synced");
      load();
    } catch (e) {
      M("Failed · " + e.message + " · saved for retry");
    }
  }
  useEffect(() => {
    let video = v.current;
    sync();
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("online", sync);
      (video.srcObject as MediaStream)?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  function capture() {
    let a = v.current;
    if (!a.videoWidth) return M("Start camera first");
    let canvas = document.createElement("canvas");
    canvas.width = Math.min(1600, a.videoWidth);
    canvas.height = (a.videoHeight * canvas.width) / a.videoWidth;
    canvas.getContext("2d").drawImage(a, 0, 0, canvas.width, canvas.height);
    let photo = canvas.toDataURL("image/jpeg", 0.88),
      captured = new Date().toISOString();
    stop();
    M("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        let lat = c.latitude,
          lng = c.longitude,
          accuracy = c.accuracy,
          distance = prev
            ? Math.hypot(
                lat - prev.lat,
                (lng - prev.lng) * Math.cos((lat * Math.PI) / 180),
              ) * 111195
            : null;
        A({ lat, lng, accuracy, distance, captured, photo, project });
        M(
          accuracy > 30 || distance > 30
            ? "Check location and retake if needed"
            : "GPS accuracy ±" + Math.round(accuracy) + " m",
        );
      },
      (e) => M(e.message),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }
  return (
    <section className="box">
      <h2>Weekly field report</h2>
      <p>
        Use a trusted device. GPS and camera authenticity cannot be guaranteed.
        Sign out to clear cached assignments.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          let f = e.currentTarget,
            b: any = Object.fromEntries(new FormData(f));
          if (!shot || project !== shot.project)
            return M("Capture a photo first");
          try {
            await queue("put", {
              ...shot,
              ...b,
              user: id,
              id: crypto.randomUUID(),
              version: projects.find((r) => r.id === project).updated,
              progress: +b.progress,
              spent: b.spent ? +b.spent : null,
            });
            M("Saved");
            A(null);
            if (navigator.onLine) sync();
          } catch (e) {
            M(e.message);
          }
        }}
      >
        <select
          required
          value={project}
          onChange={(e) => {
            P(e.target.value);
            A(null);
          }}
        >
          <option value="">Select assignment</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {prev && (
          <>
            <img src={prev.photo} />
            <button type="button" onClick={() => T(!overlay)}>
              Toggle overlay
            </button>
          </>
        )}
        <div style={{ position: "relative" }}>
          <video ref={v} autoPlay playsInline muted />
          {overlay && prev && (
            <img
              style={{ position: "absolute", left: 0, opacity: 0.35 }}
              src={prev.photo}
            />
          )}
        </div>
        <button
          type="button"
          className="outline"
          disabled={!project}
          onClick={async () => {
            try {
              stop();
              v.current.srcObject = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment", width: { ideal: 1600 } },
              });
            } catch (e) {
              M(e.message);
            }
          }}
        >
          Start camera
        </button>
        <button type="button" onClick={capture}>
          Capture with GPS
        </button>
        {shot && <img src={shot.photo} />}
        <input
          required
          type="number"
          name="progress"
          min="0"
          max="100"
          placeholder="Progress %"
        />
        <input
          name="spent"
          type="number"
          min="0"
          placeholder="Total expenditure ₹"
        />
        <input name="work" required placeholder="Work completed" />
        <input name="issue" placeholder="Issues" />
        <input name="notes" placeholder="Remarks" />
        <button className="primary">Save report</button>
      </form>
      {msg}
      <button onClick={sync}>Sync now</button>
    </section>
  );
}
export function Review({ reports, role, action }) {
  const [err, E] = state("");
  return (
    <section className="box">
      <h2>Inspection history</h2>
      {err}
      {!reports.length && "No submitted reports"}
      {reports.map((r) => (
        <article key={r.id}>
          <h3>
            {r.project} · {r.captured}
          </h3>
          <img src={r.photo} />
          <p>
            {r.work} · {r.progress}% · {r.issue} · {r.notes} · GPS ±
            {Math.round(r.accuracy)} m · {r.decision || "Pending"} {r.remarks}
          </p>
          {r.finding && (
            <div className="box">
              <h3>Advisory ? {r.finding.result}</h3>
              {Object.entries(r.finding)
                .filter(([k]) => !["result", "raw"].includes(k))
                .map(([k, v]) => (
                  <p key={k}>
                    {k} ? {String(v)}
                  </p>
                ))}
              {r.advice && (
                <p>
                  {r.advice.choice} ? {r.advice.remarks}
                </p>
              )}
            </div>
          )}
          {role === "AE / AEE" &&
            !r.decision &&
            (!r.finding ? (
              <button
                className="outline"
                onClick={() =>
                  action("compare", { id: r.id }).catch((e) => E(e.message))
                }
              >
                Compare with previous approved photo
              </button>
            ) : (
              !r.advice && (
                <div className="actions">
                  {["Accept", "Correct", "Reject"].map((choice) => (
                    <button
                      key={choice}
                      onClick={() => {
                        let remarks = prompt("AI review or correction");
                        if (remarks)
                          action("advice", { id: r.id, choice, remarks }).catch(
                            (e) => E(e.message),
                          );
                      }}
                    >
                      {choice} advisory
                    </button>
                  ))}
                </div>
              )
            ))}
          {role === "AE / AEE" && !r.decision && (!r.finding || r.advice) && (
            <div className="actions">
              {["Accept", "Correct", "Reject"].map((decision) => (
                <button
                  className="outline"
                  key={decision}
                  onClick={() => {
                    let remarks = prompt("Engineering remarks");
                    if (remarks)
                      action("review", { id: r.id, decision, remarks }).catch(
                        (e) => E(e.message),
                      );
                  }}
                >
                  {decision}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
