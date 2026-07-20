import { build, parseArgs, resolvePresentation } from "./lib.mjs";
try {
  const { out } = await build(resolvePresentation(parseArgs().path));
  console.log(`Gebaut: ${out}`);
} catch (e) { console.error(`BUILD FEHLGESCHLAGEN:\n${e.message}`); process.exitCode = 1; }
