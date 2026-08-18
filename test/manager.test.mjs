import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
  assert.match(await page.text(), /Präsentations-Manager/);
});
