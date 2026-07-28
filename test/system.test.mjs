import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  parseSlide, parseSlideContent, parseMediaContent, splitSlides, collectReferences,
  outputPath, buildHtml, validate, build, exceedsSizeWarning, MEDIA_FILE_WARNING_BYTES, ROOT
} from "../scripts/lib.mjs";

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

async function validateMarkdown(markdown, sources = "{}\n", assets = {}) {
  const dir = path.join(ROOT, "presentations", "test-temp", `phase-2a-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), "title: Test\nlearningField: Test\ntopic: Phase 2A\nstatus: draft\n");
  await fs.writeFile(path.join(dir, "slides.md"), markdown);
  await fs.writeFile(path.join(dir, "sources.yml"), sources);
  for (const [relative, content] of Object.entries(assets)) {
    const file = path.join(dir, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }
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
test("Medienparser erkennt nur eigenständige Direktiven und Bilder auf oberster Ebene", () => {
  const content = parseMediaContent(`## Medium

\`\`\`md
@[video](assets/code.mp4 "Nur Code")
\`\`\`

<!-- notes
@[video](assets/notiz.mp4 "Nur Notiz")
-->

@[video](assets/demo.mp4 "Zugänglicher Videotitel")`);
  assert.equal(content.videos.length, 1);
  assert.equal(content.videos[0].path, "assets/demo.mp4");
  assert.equal(content.videos[0].title, "Zugänglicher Videotitel");
  assert.equal(content.images.length, 0);
});
test("Medienlayout rendert Bild, Video, Beschriftung, Quelle und Vollbild semantisch", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: cover\nmediaWidth: 70\nmediaHeight: 55\nbrowserFullscreen: true\nmediaCaption: Kurze **Beschriftung**\n-->\n## Bild\n![Arbeitsplatz mit Schutzbrille](assets/bild.svg)\n<!-- image-source: quelle -->",
    "<!-- slide\ntype: content\nlayout: media\nmediaStage: slide\nvideoPoster: assets/poster.svg\nvideoCaptions: assets/demo.vtt\n-->\n## Unsichtbarer Bühnentitel\n@[video](assets/demo.mp4 \"Demonstrationsvideo\")"
  ], { quelle: { type: "own", title: "Eigenes Bild", author: "Autor" } }));
  assert.match(html, /class="slide-type-image layout-media media-stage-content/);
  assert.match(html, /data-media-fit="cover"/);
  assert.match(html, /--media-width:70%;--media-height:55%/);
  assert.match(html, /class="primary-media"[^>]+alt="Arbeitsplatz mit Schutzbrille"/);
  assert.match(html, /class="media-fullscreen-button"/);
  assert.match(html, /class="media-caption">Kurze <strong>Beschriftung<\/strong>/);
  assert.match(html, /class="image-attribution"/);
  assert.match(html, /layout-media media-stage-slide/);
  assert.match(html, /<video[^>]+preload="metadata"[^>]+controls/);
  assert.match(html, /<track kind="captions"[^>]+demo\.vtt/);
  assert.doesNotMatch(html, /autoplay| muted/);
  assert.doesNotMatch(html, /@\[video\]\(/);
  assert.match(html, /theme\/media\.js/);
});
test("Medienvalidierung prüft Struktur, Metadaten, Barrierefreiheit und lokale Pfade", async () => {
  const valid = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: contain\nmediaWidth: 80\nmediaHeight: 70\nmediaBackground: theme\nbrowserFullscreen: true\nmediaCaption: Beschreibung\n-->\n## Lokal\n![Aussagekräftiges Diagramm](assets/Bild.svg)\n<!-- image-source: quelle -->",
    "<!-- slide\ntype: content\nlayout: media\nvideoPoster: assets/Bild.svg\nvideoCaptions: assets/demo.vtt\n-->\n## Video\n@[video](assets/demo.mp4 \"Video zum Test\")"
  ].join("\n\n---\n\n");
  const assets = {
    "assets/Bild.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100\" height=\"50\"></svg>",
    "assets/demo.mp4": "test",
    "assets/demo.vtt": "WEBVTT\n\n00:00.000 --> 00:01.000\nTest\n"
  };
  const sources = "quelle:\n  type: own\n  title: Eigenes Diagramm\n  author: Autor\n";
  const okay = await validateMarkdown(valid, sources, assets);
  assert.deepEqual(okay.errors, []);

  const invalid = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\nmediaFit: cover\n-->\n## Falsches Layout\n@[video](assets/demo.mp4 \"Video\")",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: stretch\nmediaWidth: 9\nmediaHeight: 101\nmediaStage: page\nmediaBackground: blue\nbrowserFullscreen: yes\n-->\n## Fehler\n![](assets/bild.svg)\n\nZusatztext",
    "<!-- slide\ntype: content\nlayout: media\nvideoPoster: assets/demo.mp4\nvideoCaptions: assets/demo.txt\n-->\n@[video](https://example.org/demo.mp4)",
    "<!-- slide\ntype: image\nlayout: media\n-->\n![Bild](assets/bild.svg)\n![Zweites Bild](assets/bild.svg)",
    "<!-- slide\ntype: image\nlayout: media\n-->\n![Bild mit falscher Schreibweise](assets/BILD.svg)",
    "<!-- slide\ntype: image\nlayout: media\n-->\nZusatz ![Bild](assets/bild.svg)"
  ].join("\n\n---\n\n");
  const bad = await validateMarkdown(invalid, "{}", {
    "assets/bild.svg": assets["assets/Bild.svg"],
    "assets/demo.mp4": "test",
    "assets/demo.txt": "Text"
  });
  for (const expected of [
    "nur mit \"layout: media\"", "mediaFit", "mediaWidth", "mediaHeight", "mediaStage",
    "mediaBackground", "browserFullscreen", "Alt-Text", "weiteren sichtbaren Inhalt",
    "zugänglichen Titel", "Nur lokale Dateien", "exakt ein primäres Medium", "Gross-/Kleinschreibung", "allein in seinem Markdown-Absatz"
  ]) assert.ok(bad.errors.some(error => error.includes(expected)), `Fehlende Medienmeldung: ${expected}\n${bad.errors.join("\n")}`);
});
test("Dateigrössenwarnung verwendet eine strikte 25-MB-Grenze", () => {
  assert.equal(exceedsSizeWarning(MEDIA_FILE_WARNING_BYTES), false);
  assert.equal(exceedsSizeWarning(MEDIA_FILE_WARNING_BYTES + 1), true);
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
test("Build kopiert Medien, Poster und Untertitel mit unveränderten Referenzen", async () => {
  const dir = path.join(ROOT, "presentations", "abnahme", "phase-2b");
  const out = path.join(ROOT, "dist", "test-media-assets");
  try {
    const result = await build(dir, { visualCheck: false, outOverride: out });
    assert.equal(result.out, out);
    for (const relative of ["assets/medienmotiv.svg", "assets/demo.webm", "assets/video-poster.svg", "assets/demo.vtt"])
      await fs.access(path.join(out, relative));
    const html = await fs.readFile(path.join(out, "index.html"), "utf8");
    for (const relative of ["assets/medienmotiv.svg", "assets/demo.webm", "assets/video-poster.svg", "assets/demo.vtt"])
      assert.ok(html.includes(relative), `Fehlende Build-Referenz: ${relative}`);
    assert.doesNotMatch(html, /@\[video\]\(/);
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
test("Build kopiert validierte Medien auch ausserhalb des assets-Ordners", async () => {
  const dir = path.join(ROOT, "presentations", "test-temp", "media-relative");
  const out = path.join(ROOT, "dist", "test-media-relative");
  await fs.mkdir(path.join(dir, "media"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), "title: Medienpfad\nlearningField: Test\ntopic: Medien\nstatus: draft\n");
  await fs.writeFile(path.join(dir, "sources.yml"), "{}\n");
  await fs.writeFile(path.join(dir, "slides.md"), "<!-- slide\ntype: title\n-->\n# Test\n\n---\n\n<!-- slide\ntype: image\nlayout: media\n-->\n## Medium\n![Lokales Testbild](media/demo.svg)\n");
  await fs.writeFile(path.join(dir, "media", "demo.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100\" height=\"50\"></svg>");
  try {
    await build(dir, { visualCheck: false, outOverride: out });
    await fs.access(path.join(out, "media", "demo.svg"));
    assert.match(await fs.readFile(path.join(out, "index.html"), "utf8"), /src="media\/demo\.svg"/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
test("Moodle-Paket legt den Präsentationsinhalt an die ZIP-Wurzel", async () => {
  const script=await fs.readFile(path.join(ROOT,"scripts","package-moodle.mjs"),"utf8");
  assert.match(script,/archive\.directory\(out,\s*false\)/);
  assert.doesNotMatch(script,/sources\.yml|slides\.md|presentation\.yml/);
});
