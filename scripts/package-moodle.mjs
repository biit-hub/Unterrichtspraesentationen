import fs from "node:fs/promises";
import path from "node:path";
import archiver from "archiver";
import { createWriteStream } from "node:fs";
import { build, exceedsSizeWarning, PACKAGE_WARNING_BYTES, parseArgs, resolvePresentation, ROOT } from "./lib.mjs";
const dir = resolvePresentation(parseArgs().path);
try {
  const { out, data } = await build(dir);
  const rel = path.relative(path.join(ROOT, "presentations"), dir), zip = path.join(ROOT, "dist", "moodle", `${rel}.zip`);
  await fs.mkdir(path.dirname(zip), { recursive: true });
  await new Promise((resolve, reject) => {
    const output = createWriteStream(zip), archive = archiver("zip", { zlib: { level: 9 } });
    output.on("close", resolve); archive.on("error", reject); archive.pipe(output); archive.directory(out, false); archive.finalize();
  });
  const zipSize = (await fs.stat(zip)).size;
  if (data.externalDependencies?.length)
    console.warn(`WARNUNG: Moodle-Paket enthält ${data.externalDependencies.length} externe Abhängigkeit(en). Ohne Internet bleiben lokale Platzhalter und Direktlinks verfügbar; Details stehen in build-info.json.`);
  if (exceedsSizeWarning(zipSize, PACKAGE_WARNING_BYTES))
    console.warn(`WARNUNG: Das Moodle-ZIP ist ${(zipSize / 1024 / 1024).toFixed(1)} MB gross (Empfehlung: höchstens 100 MB). Komprimiere insbesondere Videos.`);
  console.log(`Moodle-ZIP: ${zip}`);
} catch (e) { console.error(`MOODLE-EXPORT FEHLGESCHLAGEN:\n${e.message}`); process.exitCode = 1; }
