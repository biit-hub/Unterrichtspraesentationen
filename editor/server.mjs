import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const editorDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(editorDir, "..");
const port = Number(process.env.EDITOR_PORT || 4174);
const routes = new Map([
  ["/", path.join(editorDir, "index.html")],
  ["/index.html", path.join(editorDir, "index.html")],
  ["/app.js", path.join(editorDir, "app.js")],
  ["/styles.css", path.join(editorDir, "styles.css")],
  ["/vendor/marked.esm.js", path.join(rootDir, "node_modules", "marked", "lib", "marked.esm.js")]
]);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

function slidesPath(id) {
  if (typeof id !== "string" || !id || id.includes("\\") || id.split("/").includes("..")) throw new Error("Ungültige Präsentations-ID.");
  const presentations = path.join(rootDir, "presentations");
  const file = path.resolve(presentations, ...id.split("/"), "slides.md");
  if (!file.startsWith(`${presentations}${path.sep}`)) throw new Error("Datei liegt ausserhalb des Präsentationsordners.");
  return file;
}

async function requestText(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 10 * 1024 * 1024) throw new Error("Markdown-Datei ist zu gross.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    const pathname = url.pathname;
    if (pathname === "/api/document" && request.method === "GET") {
      const file = slidesPath(url.searchParams.get("path"));
      const body = await fs.readFile(file, "utf8");
      response.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-store" });
      response.end(body);
      return;
    }
    if (pathname === "/api/document" && request.method === "PUT") {
      const file = slidesPath(url.searchParams.get("path"));
      await fs.writeFile(file, await requestText(request), "utf8");
      response.writeHead(204, { "Cache-Control": "no-store" });
      response.end();
      return;
    }
    const file = routes.get(pathname);
    if (!file) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Nicht gefunden");
      return;
    }
    const body = await fs.readFile(file);
    response.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-src 'none'"
    });
    response.end(body);
  } catch (error) {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(`Editor konnte nicht geladen werden: ${error.message}`);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Markdown-Editor: http://127.0.0.1:${port}`);
  console.log("Beenden mit Strg+C");
});
