import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import chokidar from "chokidar";
import { WebSocketServer } from "ws";
import { build, parseArgs, resolvePresentation, ROOT } from "./lib.mjs";
const args = parseArgs(), dir = resolvePresentation(args.path), port = Number(args.port || 4173);
let out;
async function rebuild() { try { ({ out } = await build(dir, { visualCheck: false })); console.log(`[${new Date().toLocaleTimeString()}] Neu gebaut`); wss.clients.forEach(c => c.send("reload")); } catch (e) { console.error(e.message); } }
const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  let file = path.join(out, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(out)) { res.writeHead(403).end(); return; }
  try {
    let content = await fs.readFile(file);
    if (path.extname(file) === ".html") content = Buffer.from(content.toString().replace("</body>", `<script>const ws=new WebSocket("ws://"+location.host);ws.onmessage=()=>location.reload()</script></body>`));
    res.setHeader("Content-Type", ({".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml",".png":"image/png"}[path.extname(file)] || "application/octet-stream")); res.end(content);
  } catch { res.writeHead(404).end("Nicht gefunden"); }
});
const wss = new WebSocketServer({ server });
await rebuild();
chokidar.watch([dir, path.join(ROOT, "template"), path.join(ROOT, "config")], { ignoreInitial: true }).on("all", rebuild);
server.listen(port, () => console.log(`Vorschau: http://localhost:${port}\nBeenden mit Ctrl+C`));
