import { parseArgs, resolvePresentation, validate } from "./lib.mjs";
const dir = resolvePresentation(parseArgs().path);
const result = await validate(dir);
result.warnings.forEach(x => console.warn(`WARNUNG: ${x}`));
result.errors.forEach(x => console.error(`FEHLER: ${x}`));
if (result.errors.length) process.exitCode = 1;
else console.log(`Gültig: ${dir}${result.warnings.length ? ` (${result.warnings.length} Warnung(en))` : ""}`);
