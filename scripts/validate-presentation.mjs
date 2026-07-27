import fs from "node:fs/promises";
import path from "node:path";
import { build, parseArgs, resolvePresentation, validate, ROOT } from "./lib.mjs";
const dir = resolvePresentation(parseArgs().path);
const result = await validate(dir);
result.warnings.forEach(x => console.warn(`WARNUNG: ${x}`));
result.errors.forEach(x => console.error(`FEHLER: ${x}`));
if (result.errors.length) process.exitCode = 1;
else {
  const temp = path.join(ROOT, "dist", ".validation", `${process.pid}-${Date.now()}`);
  try {
    await build(dir, { outOverride: temp });
    console.log(`Gültig (statisch und visuell): ${dir}${result.warnings.length ? ` (${result.warnings.length} Warnung(en))` : ""}`);
  } catch (error) {
    console.error(`FEHLER: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  }
}
