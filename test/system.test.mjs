import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseSlide, parseSlideContent, splitSlides, collectReferences, outputPath, buildHtml, validate, build, ROOT } from "../scripts/lib.mjs";

function presentationData(rawSlides, sources = {}) {
  const slides = rawSlides.map((raw, index) => parseSlide(raw, index));
  const refs = collectReferences(slides);
  return {
    config: {
      title: "Test", language: "de-CH", learningField: "Test", topic: "Bausteine",
      theme: { transition: "none" },
      sources: { enabled: true, generateSlides: false, showImageAttribution: true, showSlideReferences: true }
    },
    slides, refs, sources
  };
}

async function validateMarkdown(markdown, sources = "{}\n") {
  const dir = path.join(ROOT, "presentations", "test-temp", `phase-2a-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), "title: Test\nlearningField: Test\ntopic: Phase 2A\nstatus: draft\n");
  await fs.writeFile(path.join(dir, "slides.md"), markdown);
  await fs.writeFile(path.join(dir, "sources.yml"), sources);
  try { return await validate(dir); }
  finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); }
}

test("Folientrennung ignoriert Trennlinien in Code", () => {
  const slides = splitSlides("# A\n\n---\n\n# B");
  assert.equal(slides.length, 2);
});
test("Metadaten und Standardwerte", () => {
  const s = parseSlide("<!-- slide\ntype: assignment\n-->\n## Auftrag", 1);
  assert.equal(s.meta.category, "assignment"); assert.equal(s.meta.layout, "top");
  assert.equal(s.meta.fit, "auto");
  assert.equal(parseSlide("# Titel", 0).meta.type, "title");
});
test("Fit-Metadaten und semantische Slide-Shell werden gerendert", () => {
  const slide=parseSlide("<!-- slide\ntype: content\nfit: off\ntitleSize: 40\ncontentSize: 27\n-->\n## Titel\nText",0);
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:false,showSlideReferences:false}},slides:[slide],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data);
  assert.match(html,/class="slide-shell"/);
  assert.match(html,/class="slide-content"/);
  assert.match(html,/data-fit="off"/);
  assert.match(html,/data-title-size="40"/);
  assert.match(html,/data-content-size="27"/);
});
test("Spalten werden strukturiert gerendert und Standardbreiten bleiben verhältnisbasiert", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: theory\nlayout: columns\ncolumns: 2\n-->\n## Zwei Spalten\nLinks\n<!-- column -->\nRechts",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnWidths: [65, 35]\ncolumnGap: 24\ncolumnTypes: [text, image]\n-->\n## Ungleich\nText\n<!-- column -->\n![Bild](data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='200'%20height='100'%3E%3C/svg%3E)",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 3\n-->\n## Drei\nA\n<!-- column -->\nB\n<!-- column -->\nC"
  ]));
  assert.match(html, /class="slide-type-theory layout-columns/);
  assert.match(html, /--column-template:1fr 1fr;--column-gap:32px;--column-count:2/);
  assert.match(html, /--column-template:65fr 35fr;--column-gap:24px;--column-count:2/);
  assert.match(html, /column-type-text/);
  assert.match(html, /column-type-image/);
  assert.match(html, /--column-template:1fr 1fr 1fr/);
  assert.equal((html.match(/<!--\s*column\s*-->/gi) || []).length, 0);
});
test("Spaltenmarker werden nur auf oberster Markdown-Ebene erkannt", () => {
  const content = parseSlideContent("## Marker\n\n```md\n<!-- column -->\n```\n\n<!-- notes\n<!-- column -->\n-->\n\n<!-- codex\n<!-- column -->\n-->\n\n<!-- column -->\nZwei");
  assert.equal(content.markerCount, 1);
  assert.equal(content.columns.length, 2);
  assert.match(content.columns[0].map(token => token.raw).join(""), /```md/);
});
test("Alle Hinweisboxen, Titel, compact und Markdown werden semantisch gerendert", () => {
  const boxes = [
    "> [!FRAGE]\n> Warum?",
    "> [!HINWEIS] Eigener **Titel**\n> Text mit [Link](https://example.org), `Code` und [@quelle].\n>\n> - Eins\n> - Zwei\n>\n> ![Miniatur](data:image/png;base64,AA==)\n> <!-- image-source: quelle -->",
    "> [!WARNUNG|compact]\n> Vorsicht.",
    "> [!FALSCH]\n> Nicht so.",
    "> [!RICHTIG]\n> So ist es richtig."
  ].join("\n\n");
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide\ntype: content\n-->\n## Boxen\n${boxes}\n\n<div class="hint">Bestehender Hinweis</div>`
  ], { quelle: { type: "own", title: "Quelle", author: "Autor" } }));
  for (const type of ["frage", "hinweis", "warnung", "falsch", "richtig"]) assert.match(html, new RegExp(`callout-${type}`));
  assert.match(html, /callout-compact/);
  for (const title of ["Frage", "Warnung", "Falsch", "Richtig"]) assert.match(html, new RegExp(`callout-title\">${title}<`));
  assert.match(html, /<strong>Titel<\/strong>/);
  assert.match(html, /class="citation"/);
  assert.match(html, /class="image-attribution"/);
  const hintStart = html.indexOf("callout-hinweis");
  assert.ok(html.indexOf("image-attribution", hintStart) < html.indexOf("</aside>", hintStart));
  assert.match(html, /<ul>/);
  assert.match(html, /class="hint">Bestehender Hinweis/);
  assert.doesNotMatch(html, /\[!(?:FRAGE|HINWEIS|WARNUNG|FALSCH|RICHTIG)/);
});
test("Spalten- und Hinweisboxvalidierung meldet Eigenschaften mit Korrekturhilfe", async () => {
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\n-->\n## Marker\n<!-- column -->\nText",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 4\ncolumnWidths: [60, 20]\ncolumnGap: 97\ncolumnTypes: [text, video, mixed]\n-->\n## Fehler\n![Bild](data:image/png;base64,AA==)\n<!-- column -->\nB",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnWidths: [60, 39]\n-->\n## Summe\nA\n<!-- column -->\nB",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 5\n-->\n## Zu viele\nA\n<!-- column -->\nB\n<!-- column -->\nC\n<!-- column -->\nD\n<!-- column -->\nE",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnTypes: [text, mixed]\n-->\n## Warnung\n![Bild](data:image/png;base64,AA==)\n<!-- column -->\nB",
    "<!-- slide\ntype: content\n-->\n## Boxen\n> [!UNBEKANNT]\n> Text\n\n> [!HINWEIS|gross]\n> Text\n\n> [!HINWEIS]\n> Aussen\n> > [!FRAGE]\n> > Innen"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(markdown);
  for (const property of ["layout", "columns muss", "columnWidths", "columnGap", "columnTypes", "Hinweisboxtyp", "Hinweisbox-Modifikator", "Verschachtelte Hinweisboxen"])
    assert.ok(result.errors.some(error => error.includes(property)), `Fehlende Meldung für ${property}`);
  assert.ok(result.errors.every(error => !error.includes("Folie") || /Folie \d+/.test(error)));
  assert.ok(result.warnings.some(warning => warning.includes("columns ist 4")));
  assert.ok(result.warnings.some(warning => warning.includes('"text"-Spalte')));
});
test("Quellen erhalten stabile Nummern", () => {
  const refs = collectReferences([{index:1,raw:"A [@zwei] [@eins; @zwei]",meta:{}},{index:2,raw:"[@eins]",meta:{}}]);
  assert.deepEqual(refs.order, ["zwei", "eins"]); assert.equal(refs.numbers.zwei, 1);
});
test("Ausgabepfad folgt Präsentationspfad", () => {
  assert.equal(outputPath(path.join(ROOT,"presentations","lf","thema")), path.join(ROOT,"dist","lf","thema"));
});
test("Build entfernt Codex-Kommentare, behält Notes nur als Notes", () => {
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("<!-- slide\ntype: title\n-->\n# T\n<!-- codex\ngeheim\n-->\n<!-- notes\nHinweis\n-->",0)],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data,new Date("2026-07-20T12:00:00Z"));
  assert.ok(!html.includes("geheim")); assert.match(html,/class="notes">Hinweis/);
});
test("Validierung meldet fehlende Quelle und ungültigen Status", async () => {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"praes-"));
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: T\nlearningField: LF\ntopic: X\nstatus: falsch\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# T [@fehlt]\n\n---\n\n<!-- slide\ntype: content\ncontentSize: 20\n-->\n## Klein\nText\n");
  const original=path.join(ROOT,"presentations","test-temp-validation");
  await fs.mkdir(path.dirname(original),{recursive:true}); await fs.rename(dir,original);
  try {
    const r=await validate(original);
    assert.ok(r.errors.some(e=>e.includes("Unbekannter Status")));
    assert.ok(r.errors.some(e=>e.includes('Quelle "fehlt"')));
    assert.ok(r.warnings.some(e=>e.includes("Manuelle Inhaltsschrift 20 px")));
  }
  finally { await fs.rm(original,{recursive:true,force:true}); }
});
test("Langes Quellenverzeichnis wird aufgeteilt", () => {
  const sources=Object.fromEntries(Array.from({length:13},(_,i)=>[`q${i}`,{type:"own",title:`Q${i}`,author:"A"}]));
  const order=Object.keys(sources), numbers=Object.fromEntries(order.map((k,i)=>[k,i+1]));
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:true,generateSlides:true,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("# T",0)],refs:{order,numbers},sources};
  const html=buildHtml(data);
  assert.equal((html.match(/sources-slide/g)||[]).length,3);
  assert.match(html,/data-content-size="21"/);
  assert.match(html,/data-min-content-size="16"/);
});
test("Einzel-Build lässt fremden Output unverändert", async () => {
  const dir=path.join(ROOT,"presentations","test-temp","datum"), other=path.join(ROOT,"dist","test-temp","fremd");
  await fs.mkdir(path.join(dir,"assets"),{recursive:true}); await fs.mkdir(other,{recursive:true});
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: Datum\nlearningField: Test\ntopic: Datum\nstatus: draft\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# Datum\n");
  await fs.writeFile(path.join(other,"marker.txt"),"unverändert");
  try {
    const result=await build(dir,{visualCheck:false});
    assert.equal(await fs.readFile(path.join(other,"marker.txt"),"utf8"),"unverändert");
    const info=JSON.parse(await fs.readFile(path.join(result.out,"build-info.json"),"utf8"));
    assert.equal(info.presentation,"presentations/test-temp/datum");
  } finally {
    await fs.rm(path.join(ROOT,"presentations","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
    await fs.rm(path.join(ROOT,"dist","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
  }
});
test("Moodle-Paket legt den Präsentationsinhalt an die ZIP-Wurzel", async () => {
  const script=await fs.readFile(path.join(ROOT,"scripts","package-moodle.mjs"),"utf8");
  assert.match(script,/archive\.directory\(out,\s*false\)/);
  assert.doesNotMatch(script,/sources\.yml|slides\.md|presentation\.yml/);
});
