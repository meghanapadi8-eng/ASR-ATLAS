import { spawn, execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
let cwd = mkdtempSync(join(tmpdir(), "atlas-")),
  file = resolve("server.mjs"),
  env = { ...process.env, PORT: "43891", ATLAS_PASSWORD: randomUUID() };
for (let [id, role] of Object.entries({
  admin: "Data Administrator",
  field: "Engineering Assistant",
  review: "AE / AEE",
}))
  execFileSync(process.execPath, [file, "user", id, role], { cwd, env });
let proc = spawn(process.execPath, [file], { cwd, env });
try {
  await new Promise((resolve, reject) => {
    proc.stdout.once("data", resolve);
    proc.once("exit", reject);
  });
  let cookie = "";
  async function post(path, data = {}) {
    let res = await fetch("http://127.0.0.1:43891/api/" + path, {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return res.json();
  }
  async function login(id) {
    assert.equal(
      await post("login", { id, password: env.ATLAS_PASSWORD }),
      true,
    );
  }
  assert.ok((await post("state")).login);
  await login("admin");
  let r = {
    kind: "Project",
    name: "Test",
    mandal: "Test",
    id: "T",
    assigned: "field",
    source: "test",
    status: "Ongoing",
  };
  assert.equal(
    await post("import", { rows: [r, { ...r, id: "B", assigned: "other" }] }),
    true,
  );
  assert.ok((await post("import", { rows: [r] })).error);
  await login("field");
  let state = await post("state");
  assert.equal(state.records.length, 1);
  assert.ok((await post("import", { rows: [r] })).error);
  let report = {
    id: randomUUID(),
    project: "T",
    user: "field",
    photo: "data:image/jpeg;base64,TEST",
    lat: 0,
    lng: 0,
    accuracy: 20,
    captured: new Date().toISOString(),
    progress: 50,
    version: state.records[0].updated,
  };
  assert.equal(await post("report", report), true);
  assert.equal(await post("report", report), true);
  assert.equal((await post("state")).reports.length, 1);
  let review = { id: report.id, decision: "Accept", remarks: "test" };
  assert.ok((await post("review", review)).error);
  await login("review");
  assert.equal(await post("review", review), true);
  assert.equal((await post("state")).records[0].progress, 50);
  console.log(
    "Access, assignment, import, deduplication, manual review passed",
  );
} finally {
  proc.kill();
}
