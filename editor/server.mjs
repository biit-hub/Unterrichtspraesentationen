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

const server = http.createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, "http://localhost").pathname;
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
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; connect-src 'none'; frame-src 'none'"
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
