import fs from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import YAML from "yaml";
import { ROOT, slugify, STATUSES } from "./lib.mjs";
const rl = readline.createInterface({ input, output });
try {
  const learningField = (await rl.question("Lernfeldname: ")).trim();
  const topic = (await rl.question("Thema: ")).trim();
  const title = (await rl.question("Präsentationstitel: ")).trim();
  const subtitle = (await rl.question("Untertitel (optional): ")).trim();
  const entered = (await rl.question("Status [draft]: ")).trim() || "draft";
  if (![learningField, topic, title].every(Boolean)) throw new Error("Lernfeld, Thema und Titel dürfen nicht leer sein.");
  if (!STATUSES.includes(entered)) throw new Error(`Status muss ${STATUSES.join(", ")} sein.`);
  const dir = path.join(ROOT, "presentations", slugify(learningField), slugify(topic));
  console.log(`Ziel: ${dir}`);
  try { await fs.access(dir); throw new Error("Ziel existiert bereits; es wurde nichts überschrieben."); } catch (e) { if (e.code !== "ENOENT") throw e; }
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), YAML.stringify({
    title, ...(subtitle && { subtitle }), learningField, topic, status: entered,
    externalMedia: { enabled: false, privacyMode: "click-to-load", allowedHosts: [] }
  }));
  await fs.writeFile(path.join(dir, "sources.yml"), "# Quellen nach Bedarf ergänzen. Anleitung: ../../../docs/quellen.md\n{}\n");
  await fs.writeFile(path.join(dir, "slides.md"), `<!-- codex
Optionale Bausteine:
- Spalten: docs/spaltenlayout.md (layout: columns und Spaltenmarker)
- Hinweisboxen: docs/hinweisboxen.md (> [!HINWEIS])
- Lokale Einzelmedien: docs/medienlayout.md (layout: media)
- Einfache Animationen: docs/animationen.md (<!-- animation ... -->)
- Externe Medien (standardmässig aus): docs/externe-medien.md
-->

<!-- slide\ntype: title\n-->\n\n# ${title}\n${subtitle ? `\n## ${subtitle}\n` : ""}\n---\n\n<!-- slide\ntype: learning-goals\nsection: Einstieg\n-->\n\n## Lernziele\n\n- Ich kann …\n\n---\n\n<!-- slide\ntype: content\nsection: Grundlagen\n-->\n\n## Inhalt\n\nErgänzen Sie hier den Inhalt.\n\n---\n\n<!-- slide\ntype: assignment\nsection: Anwendung\nduration: 10 Minuten\nsocialForm: Zweiergruppe\nsubmission: Moodle\n-->\n\n## Auftrag\n\n1. Bearbeitet …\n2. Vergleicht …\n\n---\n\n<!-- slide\ntype: exit-ticket\nsection: Abschluss\n-->\n\n## Exit-Ticket\n\nNotiere die wichtigste Erkenntnis.\n`);
  console.log(`Erstellt. Vorschau:\nnpm run presentation:dev -- --path "${path.relative(ROOT, dir)}"\nBuild:\nnpm run presentation:build -- --path "${path.relative(ROOT, dir)}"`);
} catch (e) { console.error(`FEHLER: ${e.message}`); process.exitCode = 1; } finally { rl.close(); }
