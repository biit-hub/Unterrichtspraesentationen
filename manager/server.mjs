import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { WebSocketServer } from "ws";
import { ROOT, STATUSES, outputPath } from "../scripts/lib.mjs";

const managerDir = path.dirname(fileURLToPath(import.meta.url));
const presentationsRoot = path.join(ROOT, "presentations");
const port = Number(process.env.MANAGER_PORT || 4175);
const clients = new Set();
const running = new Map();
let editorProcess = null;
let editorUrl = null;

const staticRoutes = new Map([
  ["/", "index.html"], ["/index.html", "index.html"], ["/app.js", "app.js"], ["/styles.css", "styles.css"]
]);
const contentTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) throw new Error("Anfrage ist zu gross.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function presentationDir(id) {
  if (typeof id !== "string" || !id || id.includes("\\") || id.split("/").includes("..")) throw new Error("Ungültige Präsentations-ID.");
  const resolved = path.resolve(presentationsRoot, ...id.split("/"));
  if (!resolved.startsWith(`${presentationsRoot}${path.sep}`)) throw new Error("Präsentation liegt ausserhalb des erlaubten Ordners.");
  return resolved;
}

async function readPresentation(id, directory = presentationDir(id)) {
  const configFile = path.join(directory, "presentation.yml");
  const source = await fs.readFile(configFile, "utf8");
  const config = YAML.parse(source);
  return {
    id,
    path: path.relative(ROOT, directory).split(path.sep).join("/"),
    title: String(config.title || path.basename(directory)),
    learningField: String(config.learningField || ""),
    status: String(config.status || ""),
    files: {
      html: await exists(path.join(outputPath(directory), "index.html")),
      moodle: await exists(moodlePath(directory))
    }
  };
}

async function exists(file) {
  try { await fs.access(file); return true; } catch { return false; }
}

function moodlePath(directory) {
  const relative = path.relative(presentationsRoot, directory);
  return path.join(ROOT, "dist", "moodle", `${relative}.zip`);
}

async function listPresentations() {
  const found = [];
  async function visit(directory) {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const child = path.join(directory, entry.name);
      if (await exists(path.join(child, "presentation.yml"))) {
        const id = path.relative(presentationsRoot, child).split(path.sep).join("/");
        found.push(await readPresentation(id, child));
      } else await visit(child);
    }
  }
  await visit(presentationsRoot);
  return found.sort((a, b) => `${a.learningField} ${a.title}`.localeCompare(`${b.learningField} ${b.title}`, "de-CH"));
}

function broadcast(message) {
  const text = JSON.stringify(message);
  for (const client of clients) if (client.readyState === client.OPEN) client.send(text);
}

function actionKey(id, action) { return `${id}:${action}`; }

const actionScripts = {
  validate: "validate-presentation.mjs",
  build: "build-presentation.mjs",
  moodle: "package-moodle.mjs",
  dev: "dev-server.mjs"
};

async function freePort(start = 4180) {
  for (let candidate = start; candidate < start + 100; candidate += 1) {
    const available = await new Promise(resolve => {
      const tester = net.createServer().once("error", () => resolve(false)).once("listening", () => tester.close(() => resolve(true))).listen(candidate, "127.0.0.1");
    });
    if (available) return candidate;
  }
  throw new Error("Kein freier Port für die Vorschau gefunden.");
}

async function startAction(id, action) {
  const script = actionScripts[action];
  if (!script) throw new Error("Unbekannte Aktion.");
  const directory = presentationDir(id);
  if (!await exists(path.join(directory, "presentation.yml"))) throw new Error("Präsentation wurde nicht gefunden.");
  const key = actionKey(id, action);
  if (running.has(key)) throw new Error("Diese Aktion läuft bereits.");
  if ([...running.values()].some(item => item.id === id)) throw new Error("Für diese Präsentation läuft bereits eine andere Aktion.");
  const relative = path.relative(ROOT, directory);
  const args = [path.join(ROOT, "scripts", script), "--path", relative];
  let viewerUrl = null;
  if (action === "dev") {
    const previewPort = await freePort();
    args.push("--port", String(previewPort));
    viewerUrl = `http://127.0.0.1:${previewPort}`;
  }
  const child = spawn(process.execPath, args, { cwd: ROOT, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  const runningItem = { child, id, action, viewerUrl, stopRequested: false };
  running.set(key, runningItem);
  broadcast({ type: "state", id, action, state: "running", viewerUrl });
  const relay = (stream, level) => stream.on("data", chunk => {
    for (const line of chunk.toString("utf8").split(/\r?\n/).filter(Boolean)) broadcast({ type: "output", id, action, level, line });
  });
  relay(child.stdout, "info"); relay(child.stderr, "error");
  child.on("error", error => broadcast({ type: "output", id, action, level: "error", line: error.message }));
  child.on("close", code => {
    running.delete(key);
    broadcast({ type: "state", id, action, state: runningItem.stopRequested ? "stopped" : code === 0 ? "success" : "failed", code, viewerUrl: null });
    broadcast({ type: "refresh" });
  });
  return { viewerUrl };
}

function stopAction(id, action) {
  const item = running.get(actionKey(id, action));
  if (!item) throw new Error("Diese Aktion läuft nicht.");
  item.stopRequested = true;
  item.child.kill();
}

async function setStatus(id, status) {
  if (!STATUSES.includes(status)) throw new Error(`Erlaubte Status: ${STATUSES.join(", ")}.`);
  const configFile = path.join(presentationDir(id), "presentation.yml");
  const document = YAML.parseDocument(await fs.readFile(configFile, "utf8"));
  if (document.errors.length) throw new Error(`presentation.yml ist ungültig: ${document.errors[0].message}`);
  document.set("status", status);
  await fs.writeFile(configFile, document.toString(), "utf8");
  return readPresentation(id);
}

async function ensureEditor(id) {
  const slides = path.join(presentationDir(id), "slides.md");
  if (!await exists(slides)) throw new Error("slides.md wurde nicht gefunden.");
  if (!editorProcess || editorProcess.exitCode !== null) {
    const editorPort = await freePort(4174);
    editorUrl = `http://127.0.0.1:${editorPort}`;
    editorProcess = spawn(process.execPath, [path.join(ROOT, "editor", "server.mjs")], { cwd: ROOT, env: { ...process.env, EDITOR_PORT: String(editorPort) }, windowsHide: true, stdio: "ignore" });
    editorProcess.on("exit", () => { editorProcess = null; editorUrl = null; });
    let ready = false;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (!editorProcess || editorProcess.exitCode !== null) throw new Error("Editor konnte nicht gestartet werden.");
      ready = await new Promise(resolve => {
        const socket = net.createConnection({ host: "127.0.0.1", port: editorPort }).once("connect", () => { socket.destroy(); resolve(true); }).once("error", () => resolve(false));
      });
      if (ready) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (!ready) { editorProcess.kill(); throw new Error("Editor hat nicht rechtzeitig geantwortet."); }
  }
  return `${editorUrl}/?path=${encodeURIComponent(id)}`;
}

async function createShortcuts(id, includeHtml, includeMoodle) {
  if (process.platform !== "win32") throw new Error("Windows-Verknüpfungen werden nur unter Windows unterstützt.");
  const presentation = await readPresentation(id);
  const directory = presentationDir(id);
  const html = path.join(outputPath(directory), "index.html");
  const moodle = moodlePath(directory);
  if (includeHtml && !await exists(html)) throw new Error("Der HTML-Build fehlt. Bitte zuerst Build ausführen.");
  if (includeMoodle && !await exists(moodle)) throw new Error("Das Moodle-ZIP fehlt. Bitte zuerst Moodle ausführen.");
  if (!includeHtml && !includeMoodle) throw new Error("Keine Verknüpfung ausgewählt.");
  const args = ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-File", path.join(managerDir, "create-shortcuts.ps1"), "-BaseName", `${presentation.learningField} - ${presentation.title}`];
  if (includeHtml) args.push("-HtmlTarget", html);
  if (includeMoodle) args.push("-MoodleTarget", moodle);
  const result = await new Promise((resolve, reject) => {
    const child = spawn("powershell.exe", args, { windowsHide: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    child.stdout.on("data", chunk => { stdout += chunk; }); child.stderr.on("data", chunk => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(stdout.trim()) : reject(new Error(stderr.trim() || "Ordnerauswahl wurde abgebrochen.")));
  });
  return { message: result || "Verknüpfungen erstellt." };
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    if (request.method === "GET" && url.pathname === "/api/presentations") return sendJson(response, 200, { presentations: await listPresentations(), statuses: STATUSES });
    if (request.method === "PUT" && url.pathname === "/api/status") {
      const body = await readJson(request); return sendJson(response, 200, { presentation: await setStatus(body.id, body.status) });
    }
    if (request.method === "POST" && url.pathname === "/api/actions") {
      const body = await readJson(request); return sendJson(response, 202, await startAction(body.id, body.action));
    }
    if (request.method === "DELETE" && url.pathname === "/api/actions") {
      const body = await readJson(request); stopAction(body.id, body.action); return sendJson(response, 200, { stopped: true });
    }
    if (request.method === "POST" && url.pathname === "/api/editor") {
      const body = await readJson(request); return sendJson(response, 200, { url: await ensureEditor(body.id) });
    }
    if (request.method === "POST" && url.pathname === "/api/shortcuts") {
      const body = await readJson(request); return sendJson(response, 200, await createShortcuts(body.id, body.html, body.moodle));
    }
    const staticFile = staticRoutes.get(url.pathname);
    if (request.method === "GET" && staticFile) {
      const file = path.join(managerDir, staticFile);
      response.writeHead(200, { "Content-Type": contentTypes[path.extname(file)], "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      response.end(await fs.readFile(file)); return;
    }
    sendJson(response, 404, { error: "Nicht gefunden." });
  } catch (error) { sendJson(response, 400, { error: error.message }); }
});

const wss = new WebSocketServer({ server });
wss.on("connection", socket => { clients.add(socket); socket.on("close", () => clients.delete(socket)); });
server.listen(port, "127.0.0.1", () => console.log(`Präsentations-Manager: http://127.0.0.1:${port}\nBeenden mit Strg+C`));

function shutdown() {
  for (const { child } of running.values()) child.kill();
  editorProcess?.kill();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown);
