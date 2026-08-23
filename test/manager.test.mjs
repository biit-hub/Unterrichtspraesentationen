import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { ROOT, STATUSES } from "../scripts/lib.mjs";

async function findPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
  });
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try { const response = await fetch(url); if (response.ok) return response; } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Manager wurde nicht rechtzeitig gestartet.");
}

test("Manager liefert Präsentationen und schützt Statuspfade", async t => {
  const port = await findPort();
  const child = spawn(process.execPath, [path.join(ROOT, "manager", "server.mjs")], { cwd: ROOT, env: { ...process.env, MANAGER_PORT: String(port) }, stdio: "ignore" });
  t.after(() => child.kill());
  const base = `http://127.0.0.1:${port}`;
  const response = await waitFor(`${base}/api/presentations`);
  const data = await response.json();
  assert.deepEqual(data.statuses, STATUSES);
  assert.ok(data.presentations.some(item => item.id === "lfb-mem-sii/arbeitssicherheit"));
  assert.ok(data.presentations.every(item => typeof item.files.html === "boolean" && typeof item.files.moodle === "boolean"));

  const invalid = await fetch(`${base}/api/status`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "../package.json", status: "draft" }) });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /Ungültige|ausserhalb/);

  const page = await fetch(base);
  const html = await page.text();
  assert.match(html, /Präsentations-Manager/);
  assert.match(html, /Neue Präsentation/);

  const suffix = `${process.pid}-${Date.now()}`;
  const learningField = `GUI Test ${suffix}`;
  const topic = "Neue Präsentation";
  const expectedId = `gui-test-${suffix}/neue-prasentation`;
  const testRoot = path.join(ROOT, "presentations", `gui-test-${suffix}`);
  t.after(() => fs.rm(testRoot, { recursive: true, force: true }));
  const createdResponse = await fetch(`${base}/api/presentations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ learningField, topic, title: "Testpräsentation", subtitle: "Aus dem Manager", status: "draft" })
  });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()).presentation;
  assert.equal(created.id, expectedId);
  assert.equal(created.status, "draft");
  assert.equal(await fs.readFile(path.join(testRoot, "neue-prasentation", "presentation.yml"), "utf8").then(text => text.includes("Testpräsentation")), true);
  assert.equal(await fs.stat(path.join(testRoot, "neue-prasentation", "assets")).then(stat => stat.isDirectory()), true);

  const duplicate = await fetch(`${base}/api/presentations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ learningField, topic, title: "Nicht überschreiben", status: "draft" })
  });
  assert.equal(duplicate.status, 400);
  assert.match((await duplicate.json()).error, /existiert bereits/);
});
