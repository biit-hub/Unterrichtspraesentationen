import fs from "node:fs/promises";
import path from "node:path";
import { ROOT, build, readYaml } from "./lib.mjs";
const base = path.join(ROOT, "presentations"), onlyPublished = !process.argv.includes("--all");
async function find(dir) {
  const found = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      try { await fs.access(path.join(full, "presentation.yml")); found.push(full); }
      catch { found.push(...await find(full)); }
    }
  }
  return found;
}
const items = [];
for (const dir of await find(base)) {
  const meta = await readYaml(path.join(dir, "presentation.yml"));
  if (onlyPublished && meta.status !== "published") { console.log(`Übersprungen (${meta.status}): ${path.relative(ROOT, dir)}`); continue; }
  const built = await build(dir); items.push({ ...meta, href: path.relative(path.join(ROOT, "dist"), built.out).split(path.sep).join("/") + "/" });
}
const groups = Map.groupBy(items, x => x.learningField);
const body = [...groups].map(([name, entries]) => `<section><h2>${name}</h2><ul>${entries.map(x => `<li><a href="${x.href}">${x.title}</a>${x.subtitle ? ` – ${x.subtitle}` : ""}</li>`).join("")}</ul></section>`).join("");
await fs.mkdir(path.join(ROOT, "dist"), { recursive: true });
await fs.writeFile(path.join(ROOT, "dist", "index.html"), `<!doctype html><html lang="de-CH"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unterrichtspräsentationen</title><style>body{font:18px system-ui;max-width:900px;margin:3rem auto;padding:0 1rem;color:#19324a}a{color:#075985}li{margin:.7rem 0}</style><h1>Unterrichtspräsentationen</h1>${body || "<p>Keine veröffentlichten Präsentationen.</p>"}`);
console.log(`${items.length} Präsentation(en) gebaut.`);
